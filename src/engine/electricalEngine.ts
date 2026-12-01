import { CadDocument, CadEntity, Point2D } from '../types/cad';
import {
  CatalogItem,
  ElectricalAuditIssue,
  ElectricalComponentEntity,
  ElectricalWireEntity,
  PlcModuleEntity,
  WireTypeDef,
} from '../types/electrical';
import { dist, distPointToSegment, genId } from './math';
import { getComponentWorldPins, SYMBOL_MAP } from './electricalSymbols';

export function getSheetReference(doc: CadDocument, pt: Point2D): string {
  const sheet = doc.sheetNumber || '01';
  const originX = doc.drawingOriginX ?? 20;
  const colW = doc.drawingColWidth ?? 38;
  const col = Math.max(0, Math.min(9, Math.floor((pt.x - originX) / colW)));
  return `${sheet}.${col}`;
}

export function getNextTagForFamily(docs: CadDocument[], familyPrefix: string): string {
  let maxNum = 0;
  const re = new RegExp(`^${familyPrefix}(\\d+)$`, 'i');
  for (const d of docs) {
    for (const e of d.entities) {
      if (e.type === 'elec_component' && e.role !== 'child') {
        const m = e.tag.replace(/^-/, '').match(re);
        if (m) maxNum = Math.max(maxNum, parseInt(m[1], 10));
      } else if (e.type === 'elec_plc') {
        const m = e.tag.replace(/^-/, '').match(re);
        if (m) maxNum = Math.max(maxNum, parseInt(m[1], 10));
      }
    }
  }
  return `${familyPrefix}${maxNum + 1}`;
}

// Compute automatic wire T-junction dots wherever a wire endpoint touches the interior of another wire
export function recomputeWireJunctionDots(entities: CadEntity[]): CadEntity[] {
  const wires = entities.filter((e): e is ElectricalWireEntity => e.type === 'elec_wire');
  if (wires.length === 0) return entities;

  const isOnSegmentInterior = (pt: Point2D, a: Point2D, b: Point2D, tol = 1.2): boolean => {
    const abLen = dist(a, b);
    if (abLen < tol * 2) return false;
    if (dist(pt, a) <= tol || dist(pt, b) <= tol) return false;
    return distPointToSegment(pt, a, b).distance <= tol;
  };

  return entities.map((ent) => {
    if (ent.type !== 'elec_wire') return ent;
    let startDot = false;
    let endDot = false;
    for (const other of wires) {
      if (other.id === ent.id) continue;
      if (isOnSegmentInterior(ent.start, other.start, other.end)) startDot = true;
      if (isOnSegmentInterior(ent.end, other.start, other.end)) endDot = true;
    }
    return { ...ent, startDot, endDot };
  });
}

// Auto-break underlying wire segments when dropping a schematic component on wires!
export function breakWiresForComponent(
  entities: CadEntity[],
  comp: ElectricalComponentEntity
): CadEntity[] {
  const pins = getComponentWorldPins(comp);
  if (pins.length < 2) return entities;

  const topPins = pins.filter((_, i) => SYMBOL_MAP[comp.symbolId]?.pins[i]?.side === 'top');
  const botPins = pins.filter((_, i) => SYMBOL_MAP[comp.symbolId]?.pins[i]?.side === 'bottom');
  const leftPins = pins.filter((_, i) => SYMBOL_MAP[comp.symbolId]?.pins[i]?.side === 'left');
  const rightPins = pins.filter((_, i) => SYMBOL_MAP[comp.symbolId]?.pins[i]?.side === 'right');

  const pairs: [Point2D, Point2D][] = [];
  for (let i = 0; i < Math.min(topPins.length, botPins.length); i++) {
    pairs.push([topPins[i].point, botPins[i].point]);
  }
  for (let i = 0; i < Math.min(leftPins.length, rightPins.length); i++) {
    pairs.push([leftPins[i].point, rightPins[i].point]);
  }
  if (pairs.length === 0) return entities;

  const tol = 3.5;
  const out: CadEntity[] = [];

  for (const ent of entities) {
    if (ent.type !== 'elec_wire') {
      out.push(ent);
      continue;
    }
    let broken = false;
    for (const [pA, pB] of pairs) {
      const verticalWire = Math.abs(ent.start.x - ent.end.x) < 1.5;
      const horizWire = Math.abs(ent.start.y - ent.end.y) < 1.5;
      if (verticalWire && Math.abs(ent.start.x - pA.x) <= tol && Math.abs(pA.x - pB.x) <= tol) {
        const yMinW = Math.min(ent.start.y, ent.end.y);
        const yMaxW = Math.max(ent.start.y, ent.end.y);
        const yMinP = Math.min(pA.y, pB.y);
        const yMaxP = Math.max(pA.y, pB.y);
        if (yMinW < yMinP - 1 && yMaxW > yMaxP + 1) {
          out.push({
            ...ent,
            id: genId('wire'),
            start: { x: ent.start.x, y: yMaxW },
            end: { x: ent.start.x, y: yMaxP },
          });
          out.push({
            ...ent,
            id: genId('wire'),
            start: { x: ent.start.x, y: yMinP },
            end: { x: ent.start.x, y: yMinW },
            wireNumber: undefined,
          });
          broken = true;
          break;
        }
      } else if (horizWire && Math.abs(ent.start.y - pA.y) <= tol && Math.abs(pA.y - pB.y) <= tol) {
        const xMinW = Math.min(ent.start.x, ent.end.x);
        const xMaxW = Math.max(ent.start.x, ent.end.x);
        const xMinP = Math.min(pA.x, pB.x);
        const xMaxP = Math.max(pA.x, pB.x);
        if (xMinW < xMinP - 1 && xMaxW > xMaxP + 1) {
          out.push({
            ...ent,
            id: genId('wire'),
            start: { x: xMinW, y: ent.start.y },
            end: { x: xMinP, y: ent.start.y },
          });
          out.push({
            ...ent,
            id: genId('wire'),
            start: { x: xMaxP, y: ent.start.y },
            end: { x: xMaxW, y: ent.start.y },
            wireNumber: undefined,
          });
          broken = true;
          break;
        }
      }
    }
    if (!broken) out.push(ent);
  }

  return recomputeWireJunctionDots(out);
}

// Auto-update Parent <-> Child cross-references and Source <-> Destination signal arrows across ALL project sheets!
export function recalculateProjectCrossReferences(docs: CadDocument[]): CadDocument[] {
  const parentRefs = new Map<string, string>(); // TAG -> '03.2'
  const childRefsByTag = new Map<string, string[]>(); // TAG -> ['02.2 (3P)', '03.4 (NO)']
  const srcSignals = new Map<string, string>(); // sigCode -> '01.8'
  const destSignals = new Map<string, string[]>(); // sigCode -> ['02.0']

  for (const doc of docs) {
    for (const ent of doc.entities) {
      if (ent.type !== 'elec_component') continue;
      const ref = getSheetReference(doc, ent.position);
      const normTag = ent.tag.replace(/^-/, '').toUpperCase();
      if (ent.role === 'parent') {
        parentRefs.set(normTag, ref);
      } else if (ent.role === 'child') {
        const list = childRefsByTag.get(normTag) || [];
        const kindTag =
          ent.symbolId === 'contact_no'
            ? 'NA'
            : ent.symbolId === 'contact_nc'
              ? 'NC'
              : ent.symbolId === 'contact_3p'
                ? '3P'
                : 'C';
        list.push(`${ref} (${kindTag})`);
        childRefsByTag.set(normTag, list);
      } else if (ent.symbolId === 'src_arrow' && ent.signalCode) {
        srcSignals.set(ent.signalCode.toUpperCase(), ref);
      } else if (ent.symbolId === 'dest_arrow' && ent.signalCode) {
        const list = destSignals.get(ent.signalCode.toUpperCase()) || [];
        list.push(ref);
        destSignals.set(ent.signalCode.toUpperCase(), list);
      }
    }
  }

  return docs.map((doc) => ({
    ...doc,
    entities: doc.entities.map((ent) => {
      if (ent.type !== 'elec_component') return ent;
      const normTag = ent.tag.replace(/^-/, '').toUpperCase();
      if (ent.role === 'parent') {
        const children = childRefsByTag.get(normTag);
        return {
          ...ent,
          crossRefText: children && children.length > 0 ? children.join(' | ') : undefined,
        };
      }
      if (ent.role === 'child') {
        const pRef = parentRefs.get(normTag);
        return {
          ...ent,
          crossRefText: pRef ? `← ${pRef}` : '? ORPHAN',
        };
      }
      if (ent.symbolId === 'src_arrow' && ent.signalCode) {
        const dests = destSignals.get(ent.signalCode.toUpperCase());
        return {
          ...ent,
          crossRefText: dests && dests.length > 0 ? `→ ${dests.join(', ')}` : '→ ?',
        };
      }
      if (ent.symbolId === 'dest_arrow' && ent.signalCode) {
        const src = srcSignals.get(ent.signalCode.toUpperCase());
        return {
          ...ent,
          crossRefText: src ? `← ${src}` : '← ?',
        };
      }
      return ent;
    }),
  }));
}

// Auto-number all electrical wires on a sheet using connected net tracing
export function autoNumberSheetWires(
  doc: CadDocument,
  wireTypes: WireTypeDef[]
): CadDocument {
  const wtMap = new Map(wireTypes.map((w) => [w.id, w]));
  const wires = doc.entities.filter((e): e is ElectricalWireEntity => e.type === 'elec_wire');
  if (wires.length === 0) return doc;

  // Group electrically connected wire segments into nets (Union-Find)
  const parent = new Map<string, string>();
  wires.forEach((w) => parent.set(w.id, w.id));
  const find = (x: string): string => {
    let cur = x;
    while (parent.get(cur) !== cur) cur = parent.get(cur)!;
    return cur;
  };
  const union = (a: string, b: string) => {
    const ra = find(a);
    const rb = find(b);
    if (ra !== rb) parent.set(ra, rb);
  };

  const ptNearSeg = (p: Point2D, a: Point2D, b: Point2D, tol = 1.2): boolean => {
    return distPointToSegment(p, a, b).distance <= tol;
  };

  for (let i = 0; i < wires.length; i++) {
    for (let j = i + 1; j < wires.length; j++) {
      const wa = wires[i];
      const wb = wires[j];
      if (
        ptNearSeg(wa.start, wb.start, wb.end) ||
        ptNearSeg(wa.end, wb.start, wb.end) ||
        ptNearSeg(wb.start, wa.start, wa.end) ||
        ptNearSeg(wb.end, wa.start, wa.end)
      ) {
        union(wa.id, wb.id);
      }
    }
  }

  // Assign deterministic wire numbers per net sorted top-to-bottom, left-to-right
  const netNum = new Map<string, string>();
  const prefixCounters = new Map<string, number>();
  const sheet = doc.sheetNumber || '01';

  const sortedWires = [...wires].sort(
    (a, b) => Math.min(a.start.x, a.end.x) - Math.min(b.start.x, b.end.x) || Math.max(b.start.y, b.end.y) - Math.max(a.start.y, a.end.y)
  );

  for (const w of sortedWires) {
    const root = find(w.id);
    if (!netNum.has(root)) {
      const wt = wtMap.get(w.wireTypeId);
      const pref = wt?.prefix || 'W';
      const nextN = (prefixCounters.get(pref) || 0) + 1;
      prefixCounters.set(pref, nextN);
      const label =
        pref === 'PE' || pref === 'N' || pref === '0V'
          ? `${pref}-${sheet}${String(nextN).padStart(2, '0')}`
          : `${pref}-${sheet}${String(nextN).padStart(2, '0')}`;
      netNum.set(root, label);
    }
  }

  const numbered = doc.entities.map((ent) => {
    if (ent.type !== 'elec_wire') return ent;
    const root = find(ent.id);
    return {
      ...ent,
      wireNumber: netNum.get(root) || ent.wireNumber,
    };
  });

  return {
    ...doc,
    entities: recomputeWireJunctionDots(numbered),
  };
}

export interface ElectricalReportTable {
  title: string;
  headers: string[];
  rows: string[][];
}

export function generateProjectReports(
  docs: CadDocument[],
  catalog: CatalogItem[]
): {
  bom: ElectricalReportTable;
  components: ElectricalReportTable;
  wireFromTo: ElectricalReportTable;
  plcIO: ElectricalReportTable;
  terminals: ElectricalReportTable;
} {
  const catMap = new Map(catalog.map((c) => [c.code, c]));

  // 1. BOM & Components
  const compRows: string[][] = [];
  const bomGroups = new Map<
    string,
    { code: string; mfr: string; desc: string; rating: string; tags: string[]; unitPrice: number }
  >();

  for (const doc of docs) {
    if (doc.sheetSection === 'panel') continue;
    for (const ent of doc.entities) {
      if (ent.type === 'elec_component' && (ent.role === 'parent' || ent.role === 'terminal')) {
        const ref = getSheetReference(doc, ent.position);
        const cat = ent.catalogCode ? catMap.get(ent.catalogCode) : undefined;
        const mfr = ent.manufacturer || cat?.manufacturer || 'Standard IEC';
        const code = ent.catalogCode || 'N/D';
        const desc = [ent.desc1, ent.desc2].filter(Boolean).join(' ') || cat?.description || ent.symbolId;
        compRows.push([
          `-${ent.tag}`,
          ref,
          desc,
          ent.rating || cat?.rating || '',
          mfr,
          code,
          `${ent.installation || '=IMP1'}${ent.location || '+QE1'}`,
        ]);

        const gKey = `${code}__${mfr}__${ent.symbolId}`;
        const existing = bomGroups.get(gKey);
        if (existing) {
          existing.tags.push(`-${ent.tag}`);
        } else {
          bomGroups.set(gKey, {
            code,
            mfr,
            desc: cat?.description || desc,
            rating: ent.rating || cat?.rating || '',
            tags: [`-${ent.tag}`],
            unitPrice: cat?.unitPriceEur || 0,
          });
        }
      } else if (ent.type === 'elec_plc') {
        const ref = getSheetReference(doc, ent.position);
        const cat = catMap.get(ent.catalogCode);
        compRows.push([
          `-${ent.tag}`,
          ref,
          `Modulo PLC ${ent.moduleType} (${ent.channels.length}ch)`,
          `Rack ${ent.rack} Slot ${ent.slot}`,
          ent.manufacturer,
          ent.catalogCode,
          '=IMP1+QE1',
        ]);
        const gKey = `${ent.catalogCode}__${ent.manufacturer}__plc`;
        const existing = bomGroups.get(gKey);
        if (existing) existing.tags.push(`-${ent.tag}`);
        else {
          bomGroups.set(gKey, {
            code: ent.catalogCode,
            mfr: ent.manufacturer,
            desc: cat?.description || `Modulo PLC ${ent.moduleType}`,
            rating: `${ent.channels.length} ch`,
            tags: [`-${ent.tag}`],
            unitPrice: cat?.unitPriceEur || 140,
          });
        }
      }
    }
  }

  const bomRows: string[][] = [];
  let itemIdx = 1;
  for (const g of bomGroups.values()) {
    const qty = g.tags.length;
    bomRows.push([
      String(itemIdx++),
      String(qty),
      g.code,
      g.mfr,
      g.desc,
      g.rating,
      g.tags.join(', '),
      g.unitPrice > 0 ? `€ ${(g.unitPrice * qty).toFixed(2)}` : '—',
    ]);
  }

  // 2. Wire From / To report
  const wireRows: string[][] = [];
  for (const doc of docs) {
    if (doc.sheetSection === 'panel') continue;
    const pinIndex: { label: string; pt: Point2D }[] = [];
    for (const ent of doc.entities) {
      if (ent.type === 'elec_component') {
        for (const p of getComponentWorldPins(ent)) {
          pinIndex.push({ label: `-${ent.tag}:${p.id}`, pt: p.point });
        }
      } else if (ent.type === 'elec_plc') {
        ent.channels.forEach((ch, idx) => {
          pinIndex.push({
            label: `-${ent.tag}:${ch.pin}`,
            pt: { x: ent.position.x, y: ent.position.y - 18 - idx * ent.channelSpacing },
          });
        });
      }
    }
    const nearestPin = (pt: Point2D): string => {
      let best = 'Nodo/Bus';
      let bestD = 8;
      for (const p of pinIndex) {
        const d = dist(pt, p.pt);
        if (d < bestD) {
          bestD = d;
          best = p.label;
        }
      }
      return best;
    };

    for (const ent of doc.entities) {
      if (ent.type !== 'elec_wire') continue;
      wireRows.push([
        ent.wireNumber || '(Non num.)',
        ent.wireTypeId,
        ent.gauge || '1.5 mm²',
        nearestPin(ent.start),
        nearestPin(ent.end),
        `Foglio ${doc.sheetNumber || '01'}`,
      ]);
    }
  }

  // 3. PLC I/O report
  const plcRows: string[][] = [];
  for (const doc of docs) {
    for (const ent of doc.entities) {
      if (ent.type !== 'elec_plc') continue;
      for (const ch of ent.channels) {
        plcRows.push([
          `-${ent.tag}`,
          ent.moduleType,
          `R${ent.rack}.S${ent.slot}`,
          ch.pin,
          ch.address,
          ch.desc,
          `Foglio ${doc.sheetNumber || '01'}`,
        ]);
      }
    }
  }

  // 4. Terminal Strip report
  const termRows: string[][] = [];
  for (const doc of docs) {
    const wires = doc.entities.filter((e): e is ElectricalWireEntity => e.type === 'elec_wire');
    for (const ent of doc.entities) {
      if (ent.type !== 'elec_component' || ent.role !== 'terminal') continue;
      const pins = getComponentWorldPins(ent);
      const findWireAt = (pt?: Point2D) => {
        if (!pt) return '—';
        const hit = wires.find((w) => dist(w.start, pt) < 6 || dist(w.end, pt) < 6);
        return hit?.wireNumber || hit?.wireTypeId || '—';
      };
      const parts = ent.tag.split(':');
      termRows.push([
        `-${parts[0] || 'XT1'}`,
        parts[1] || ent.pins[0] || '1',
        findWireAt(pins[0]?.point),
        findWireAt(pins[1]?.point),
        ent.desc1 || 'Morsetto campo',
        `Foglio ${doc.sheetNumber || '01'}`,
      ]);
    }
  }

  return {
    bom: {
      title: 'DISTINTA MATERIALI (BOM)',
      headers: ['Pos', 'Qtà', 'Codice Catalogo', 'Produttore', 'Descrizione', 'Dati Nominali', 'Sigle Schema', 'Stima'],
      rows: bomRows,
    },
    components: {
      title: 'ELENCO COMPONENTI SCHEMA',
      headers: ['Sigla', 'Rif. Foglio', 'Descrizione', 'Dati Nominali', 'Produttore', 'Codice', 'Ubicazione'],
      rows: compRows,
    },
    wireFromTo: {
      title: 'ELENCO FILI DA / A (WIRE FROM/TO)',
      headers: ['N° Filo', 'Tipo Filo', 'Sezione', 'Da (Comp:Pin)', 'A (Comp:Pin)', 'Foglio'],
      rows: wireRows,
    },
    plcIO: {
      title: 'ELENCO INGRESSI / USCITE PLC',
      headers: ['Modulo', 'Tipo', 'Rack.Slot', 'Mors.', 'Indirizzo', 'Descrizione Segnale', 'Foglio'],
      rows: plcRows,
    },
    terminals: {
      title: 'ELENCO MORSETTIERE',
      headers: ['Morsettiera', 'N°', 'Filo Lato Quadro', 'Filo Lato Campo', 'Descrizione', 'Foglio'],
      rows: termRows,
    },
  };
}

export function reportToCsv(table: ElectricalReportTable): string {
  const esc = (v: string) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const lines = [table.headers.map(esc).join(';'), ...table.rows.map((r) => r.map(esc).join(';'))];
  return '\uFEFF' + lines.join('\r\n');
}

// Project Electrical Audit (AEAUDIT)
export function runElectricalAudit(docs: CadDocument[]): ElectricalAuditIssue[] {
  const issues: ElectricalAuditIssue[] = [];
  const parentTags = new Map<string, { docId: string; sheet: string; entityId: string }>();
  const srcSignals = new Set<string>();
  const destSignals = new Set<string>();

  for (const doc of docs) {
    if (doc.sheetSection === 'panel') continue;
    const sheet = doc.sheetNumber || '01';
    for (const ent of doc.entities) {
      if (ent.type === 'elec_component') {
        const key = ent.tag.replace(/^-/, '').toUpperCase();
        if (ent.role === 'parent') {
          if (parentTags.has(key)) {
            issues.push({
              id: genId('aud'),
              severity: 'error',
              code: 'DUP-TAG',
              message: `Sigla componente duplicata "-${ent.tag}" (già definita nel foglio ${parentTags.get(key)!.sheet}).`,
              docId: doc.id,
              sheetNumber: sheet,
              entityId: ent.id,
              tag: ent.tag,
            });
          } else {
            parentTags.set(key, { docId: doc.id, sheet, entityId: ent.id });
          }
          if (!ent.catalogCode) {
            issues.push({
              id: genId('aud'),
              severity: 'info',
              code: 'NO-CAT',
              message: `Componente "-${ent.tag}" privo di codice catalogo per la Distinta Materiali (BOM).`,
              docId: doc.id,
              sheetNumber: sheet,
              entityId: ent.id,
              tag: ent.tag,
            });
          }
        } else if (ent.symbolId === 'src_arrow' && ent.signalCode) {
          srcSignals.add(ent.signalCode.toUpperCase());
        } else if (ent.symbolId === 'dest_arrow' && ent.signalCode) {
          destSignals.add(ent.signalCode.toUpperCase());
        }
      } else if (ent.type === 'elec_wire') {
        if (!ent.wireNumber) {
          issues.push({
            id: genId('aud'),
            severity: 'warning',
            code: 'NO-WNUM',
            message: `Filo tipo "${ent.wireTypeId}" nel foglio ${sheet} non ancora numerato (esegui Numeri filo).`,
            docId: doc.id,
            sheetNumber: sheet,
            entityId: ent.id,
          });
        }
      }
    }
  }

  // Second pass: check orphan child contacts and unmatched signal arrows
  for (const doc of docs) {
    if (doc.sheetSection === 'panel') continue;
    const sheet = doc.sheetNumber || '01';
    for (const ent of doc.entities) {
      if (ent.type !== 'elec_component') continue;
      const key = ent.tag.replace(/^-/, '').toUpperCase();
      if (ent.role === 'child' && !parentTags.has(key)) {
        issues.push({
          id: genId('aud'),
          severity: 'error',
          code: 'ORPHAN',
          message: `Contatto figlio "-${ent.tag}" senza bobina/padre corrispondente nel progetto.`,
          docId: doc.id,
          sheetNumber: sheet,
          entityId: ent.id,
          tag: ent.tag,
        });
      }
      if (ent.symbolId === 'src_arrow' && ent.signalCode && !destSignals.has(ent.signalCode.toUpperCase())) {
        issues.push({
          id: genId('aud'),
          severity: 'warning',
          code: 'SIG-DEST',
          message: `Freccia origine "${ent.signalCode}" senza freccia destinazione corrispondente.`,
          docId: doc.id,
          sheetNumber: sheet,
          entityId: ent.id,
        });
      }
      if (ent.symbolId === 'dest_arrow' && ent.signalCode && !srcSignals.has(ent.signalCode.toUpperCase())) {
        issues.push({
          id: genId('aud'),
          severity: 'warning',
          code: 'SIG-SRC',
          message: `Freccia destinazione "${ent.signalCode}" senza freccia origine corrispondente.`,
          docId: doc.id,
          sheetNumber: sheet,
          entityId: ent.id,
        });
      }
    }
  }

  return issues;
}

// Build an authentic IEC 60617 A3 electrical schematic border + 0..9 column header + Italian title block
export function buildIecSheetBorderEntities(
  sheetNum: string,
  sheetTitle: string,
  projectName: string
): CadEntity[] {
  const base = {
    layer: 'E-SQUADRATURA',
    color: '#475569',
    lineType: 'CONTINUOUS' as const,
    lineTypeScale: 1,
    lineWeight: 0.25,
  };
  const out: CadEntity[] = [];
  // Outer border 0..420 x 0..297
  out.push({ ...base, id: genId('rect'), type: 'rectangle', p1: { x: 0, y: 0 }, p2: { x: 420, y: 297 } });
  // Drawing area inner frame 20..400 x 30..287
  out.push({ ...base, id: genId('rect'), type: 'rectangle', p1: { x: 20, y: 30 }, p2: { x: 400, y: 287 } });
  // Top column index bar 20..400 x 279..287 (10 columns of 38mm)
  out.push({ ...base, id: genId('line'), type: 'line', start: { x: 20, y: 279 }, end: { x: 400, y: 279 } });
  for (let c = 0; c < 10; c++) {
    const cx = 20 + c * 38;
    if (c > 0) {
      out.push({ ...base, id: genId('line'), type: 'line', start: { x: cx, y: 279 }, end: { x: cx, y: 287 } });
    }
    out.push({
      ...base,
      color: '#94A3B8',
      id: genId('txt'),
      type: 'text',
      position: { x: cx + 17, y: 281 },
      content: String(c),
      height: 4.5,
      rotation: 0,
    });
  }
  // Bottom IEC Title Block (20..400 x 8..30)
  out.push({ ...base, id: genId('rect'), type: 'rectangle', p1: { x: 20, y: 8 }, p2: { x: 400, y: 30 } });
  out.push({ ...base, id: genId('line'), type: 'line', start: { x: 160, y: 8 }, end: { x: 160, y: 30 } });
  out.push({ ...base, id: genId('line'), type: 'line', start: { x: 315, y: 8 }, end: { x: 315, y: 30 } });
  out.push({ ...base, id: genId('line'), type: 'line', start: { x: 365, y: 8 }, end: { x: 365, y: 30 } });

  out.push({
    ...base,
    color: '#38BDF8',
    id: genId('txt'),
    type: 'text',
    position: { x: 26, y: 21 },
    content: `PROGETTO: ${projectName}`,
    height: 4.5,
    rotation: 0,
  });
  out.push({
    ...base,
    color: '#94A3B8',
    id: genId('txt'),
    type: 'text',
    position: { x: 26, y: 12 },
    content: 'OpenFCAD Electrical — Normativa IEC 60617 / CEI EN 61082',
    height: 3.6,
    rotation: 0,
  });
  out.push({
    ...base,
    color: '#F8FAFC',
    id: genId('txt'),
    type: 'text',
    position: { x: 166, y: 17 },
    content: sheetTitle.toUpperCase(),
    height: 5.0,
    rotation: 0,
  });
  out.push({
    ...base,
    color: '#94A3B8',
    id: genId('txt'),
    type: 'text',
    position: { x: 320, y: 21 },
    content: 'REV: 01',
    height: 3.8,
    rotation: 0,
  });
  out.push({
    ...base,
    color: '#94A3B8',
    id: genId('txt'),
    type: 'text',
    position: { x: 320, y: 12 },
    content: 'SCALA: 1:1',
    height: 3.6,
    rotation: 0,
  });
  out.push({
    ...base,
    color: '#F59E0B',
    id: genId('txt'),
    type: 'text',
    position: { x: 371, y: 16 },
    content: `FOG. ${sheetNum}`,
    height: 5.5,
    rotation: 0,
  });

  return out;
}

export function getUnplacedPanelComponents(
  docs: CadDocument[],
  catalog: CatalogItem[]
): {
  tag: string;
  symbolId: string;
  desc: string;
  catalogCode: string;
  manufacturer: string;
  panelWidthMm: number;
  panelHeightMm: number;
  footprintKind: ElectricalComponentEntity['role'] extends string ? any : never;
  placed: boolean;
  sheetRef: string;
}[] {
  const placedTags = new Set<string>();
  for (const d of docs) {
    for (const e of d.entities) {
      if (e.type === 'elec_panel') {
        placedTags.add(e.tag.replace(/^-/, '').toUpperCase());
      }
    }
  }
  const catMap = new Map(catalog.map((c) => [c.code, c]));
  const seen = new Set<string>();
  const out: any[] = [];

  for (const doc of docs) {
    if (doc.sheetSection === 'panel') continue;
    for (const ent of doc.entities) {
      if (ent.type === 'elec_component' && ent.role === 'parent') {
        const key = ent.tag.replace(/^-/, '').toUpperCase();
        if (seen.has(key)) continue;
        seen.add(key);
        const sym = SYMBOL_MAP[ent.symbolId];
        const cat = ent.catalogCode ? catMap.get(ent.catalogCode) : undefined;
        const w = cat?.panelWidthMm ?? sym?.panelWidthMm ?? 45;
        const h = cat?.panelHeightMm ?? sym?.panelHeightMm ?? 85;
        if (w <= 0 || h <= 0) continue; // Field-mounted devices (motors/limit switches)
        out.push({
          tag: ent.tag,
          symbolId: ent.symbolId,
          desc: ent.desc1 || cat?.description || sym?.name || '',
          catalogCode: ent.catalogCode || '',
          manufacturer: ent.manufacturer || cat?.manufacturer || 'Standard IEC',
          panelWidthMm: w,
          panelHeightMm: h,
          footprintKind: sym?.panelFootprintKind || 'breaker',
          placed: placedTags.has(key),
          sheetRef: getSheetReference(doc, ent.position),
        });
      } else if (ent.type === 'elec_plc') {
        const key = ent.tag.replace(/^-/, '').toUpperCase();
        if (seen.has(key)) continue;
        seen.add(key);
        out.push({
          tag: ent.tag,
          symbolId: 'plc',
          desc: `Modulo PLC ${ent.moduleType}`,
          catalogCode: ent.catalogCode,
          manufacturer: ent.manufacturer,
          panelWidthMm: 45,
          panelHeightMm: 110,
          footprintKind: 'plc',
          placed: placedTags.has(key),
          sheetRef: getSheetReference(doc, ent.position),
        });
      }
    }
  }
  return out;
}
