import React, { useEffect, useMemo, useState } from 'react';
import { useCadStore } from '../../store/useCadStore';
import {
  ELECTRICAL_SYMBOLS,
  renderSymbolToSvgData,
  SYMBOL_CATEGORIES,
  SYMBOL_MAP,
} from '../../engine/electricalSymbols';
import {
  generateProjectReports,
  getNextTagForFamily,
  getUnplacedPanelComponents,
  reportToCsv,
  runElectricalAudit,
} from '../../engine/electricalEngine';
import { downloadTextFile } from '../../engine/fileIO';
import {
  CatalogItem,
  ElectricalComponentEntity,
  ElectricalSymbolCategory,
  PlcChannelDef,
  PlcModuleEntity,
  WireTypeDef,
} from '../../types/electrical';

export const ElectricalModals: React.FC = () => {
  const modals = useCadStore((s) => s.modals);
  const setModal = useCadStore((s) => s.setModal);
  const documents = useCadStore((s) => s.documents);
  const doc = useCadStore((s) => s.documents.find((d) => d.id === s.activeDocId) || null);
  const project = useCadStore((s) => s.electricalProject);
  const startPlaceElectricalSymbol = useCadStore((s) => s.startPlaceElectricalSymbol);
  const startPlacePanelFootprint = useCadStore((s) => s.startPlacePanelFootprint);
  const updateEntity = useCadStore((s) => s.updateEntity);
  const runProjectCrossReferenceUpdate = useCadStore((s) => s.runProjectCrossReferenceUpdate);
  const setActiveWireType = useCadStore((s) => s.setActiveWireType);
  const upsertWireType = useCadStore((s) => s.upsertWireType);
  const insertPlcModule = useCadStore((s) => s.insertPlcModule);
  const insertLadderGrid = useCadStore((s) => s.insertLadderGrid);
  const insertReportTableOnSheet = useCadStore((s) => s.insertReportTableOnSheet);
  const jumpToEntityInSheet = useCadStore((s) => s.jumpToEntityInSheet);
  const addCatalogItem = useCadStore((s) => s.addCatalogItem);
  const updateElectricalProject = useCadStore((s) => s.updateElectricalProject);

  // 1. Icon Menu state
  const [iconCat, setIconCat] = useState<ElectricalSymbolCategory>('Interruttori e Protezioni');
  const [iconQuery, setIconQuery] = useState('');

  // 2. Edit Component state
  const editingComp = useMemo(() => {
    if (!modals.editComponent || !doc) return null;
    const found = doc.entities.find((e) => e.id === modals.editComponent);
    return found && found.type === 'elec_component' ? found : null;
  }, [modals.editComponent, doc]);

  const [cTag, setCTag] = useState('');
  const [cInst, setCInst] = useState('=IMP1');
  const [cLoc, setCLoc] = useState('+QE1');
  const [cDesc1, setCDesc1] = useState('');
  const [cDesc2, setCDesc2] = useState('');
  const [cDesc3, setCDesc3] = useState('');
  const [cMfr, setCMfr] = useState('');
  const [cCat, setCCat] = useState('');
  const [cRating, setCRating] = useState('');
  const [cPins, setCPins] = useState('');
  const [cSignal, setCSignal] = useState('');

  useEffect(() => {
    if (editingComp) {
      setCTag(editingComp.tag);
      setCInst(editingComp.installation || '=IMP1');
      setCLoc(editingComp.location || '+QE1');
      setCDesc1(editingComp.desc1 || '');
      setCDesc2(editingComp.desc2 || '');
      setCDesc3(editingComp.desc3 || '');
      setCMfr(editingComp.manufacturer || '');
      setCCat(editingComp.catalogCode || '');
      setCRating(editingComp.rating || '');
      setCPins((editingComp.pins || []).join(', '));
      setCSignal(editingComp.signalCode || '');
    }
  }, [editingComp?.id]);

  // 3. Wire Types state
  const [newWtName, setNewWtName] = useState('W_48V_DC');
  const [newWtDesc, setNewWtDesc] = useState('Comando 48V DC');
  const [newWtColor, setNewWtColor] = useState('#F472B6');
  const [newWtGauge, setNewWtGauge] = useState('1.5 mm²');
  const [newWtVolt, setNewWtVolt] = useState('48V DC');

  // 4. PLC Builder state
  const [plcTag, setPlcTag] = useState('PLC3');
  const [plcType, setPlcType] = useState<PlcModuleEntity['moduleType']>('DI');
  const [plcRack, setPlcRack] = useState(0);
  const [plcSlot, setPlcSlot] = useState(3);
  const [plcStartAddr, setPlcStartAddr] = useState('%I1.0');
  const [plcCount, setPlcCount] = useState(8);

  // 5. Ladder state
  const [ladderStyle, setLadderStyle] = useState<'iec' | 'nfpa'>('iec');
  const [ladderRungs, setLadderRungs] = useState(8);

  // 6. Reports state
  const [reportTab, setReportTab] = useState<'bom' | 'components' | 'wireFromTo' | 'plcIO' | 'terminals'>('bom');

  // 7. Catalog Browser state
  const [catSearch, setCatSearch] = useState('');
  const [newCatCode, setNewCatCode] = useState('');
  const [newCatMfr, setNewCatMfr] = useState('OpenElectra');
  const [newCatDesc, setNewCatDesc] = useState('');
  const [newCatRating, setNewCatRating] = useState('');

  // 8. Project Props state
  const [pName, setPName] = useState(project.name);
  const [pDesc, setPDesc] = useState(project.description);
  const [pCust, setPCust] = useState(project.customer);
  const [pCode, setPCode] = useState(project.projectCode);
  const [pStd, setPStd] = useState(project.standard);

  useEffect(() => {
    if (modals.projectProps) {
      setPName(project.name);
      setPDesc(project.description);
      setPCust(project.customer);
      setPCode(project.projectCode);
      setPStd(project.standard);
    }
  }, [modals.projectProps]);

  const parentTagsList = useMemo(() => {
    const tags: { tag: string; desc: string }[] = [];
    for (const d of documents) {
      for (const e of d.entities) {
        if (e.type === 'elec_component' && e.role === 'parent') {
          tags.push({ tag: e.tag, desc: e.desc1 || e.symbolId });
        }
      }
    }
    return tags;
  }, [documents, modals.editComponent]);

  const reportsData = useMemo(
    () => (modals.reports || modals.terminalStrip ? generateProjectReports(documents, project.catalog) : null),
    [modals.reports, modals.terminalStrip, documents, project.catalog]
  );

  const auditIssues = useMemo(
    () => (modals.audit ? runElectricalAudit(documents) : []),
    [modals.audit, documents]
  );

  const panelItems = useMemo(
    () => (modals.panelList ? getUnplacedPanelComponents(documents, project.catalog) : []),
    [modals.panelList, documents, project.catalog]
  );

  const filteredSymbols = ELECTRICAL_SYMBOLS.filter((s) =>
    iconQuery.trim()
      ? s.name.toLowerCase().includes(iconQuery.toLowerCase()) ||
        s.familyPrefix.toLowerCase().includes(iconQuery.toLowerCase())
      : s.category === iconCat
  );

  const filteredCatalog = project.catalog.filter(
    (c) =>
      !catSearch.trim() ||
      c.code.toLowerCase().includes(catSearch.toLowerCase()) ||
      c.description.toLowerCase().includes(catSearch.toLowerCase()) ||
      c.manufacturer.toLowerCase().includes(catSearch.toLowerCase()) ||
      c.familyPrefix.toLowerCase().includes(catSearch.toLowerCase())
  );

  return (
    <>
      {/* ==================== 1. MENU ICONE IEC 60617 (AECOMPONENT) ==================== */}
      {modals.iconMenu && (
        <div className="cad-modal-backdrop" onClick={() => setModal('iconMenu', false)}>
          <div className="cad-modal modal-xl" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <span>INSERISCI COMPONENTE: MENU ICONE SIMBOLI ({project.standard})</span>
              <button onClick={() => setModal('iconMenu', false)}>✕</button>
            </div>
            <div className="modal-toolbar">
              <input
                type="text"
                className="modal-search"
                placeholder="Cerca simbolo IEC (es. magnetotermico, contattore, motore, pulsante, KM, QF...)"
                value={iconQuery}
                onChange={(e) => setIconQuery(e.target.value)}
                autoFocus
              />
              <span className="modal-count">{filteredSymbols.length} simboli IEC 60617</span>
            </div>
            <div className="icon-menu-layout">
              <div className="icon-menu-cats">
                {SYMBOL_CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    className={`icon-cat-btn ${!iconQuery && iconCat === cat ? 'active' : ''}`}
                    onClick={() => {
                      setIconQuery('');
                      setIconCat(cat);
                    }}
                  >
                    {cat}
                  </button>
                ))}
              </div>
              <div className="icon-menu-grid">
                {filteredSymbols.map((sym) => (
                  <button
                    key={sym.id}
                    className="icon-symbol-tile"
                    onClick={() => startPlaceElectricalSymbol(sym.id)}
                    title={`${sym.name} — Prefisso IEC: -${sym.familyPrefix}`}
                  >
                    <div
                      className="icon-symbol-svg"
                      dangerouslySetInnerHTML={{ __html: renderSymbolToSvgData(sym) }}
                    />
                    <div className="icon-symbol-name">{sym.shortName}</div>
                    <div className="icon-symbol-prefix">-{sym.familyPrefix}</div>
                  </button>
                ))}
              </div>
            </div>
            <div className="modal-footer">
              <button className="ofcad-btn" onClick={() => { setModal('iconMenu', false); setModal('catalogBrowser', true); }}>
                Ricerca Catalogo...
              </button>
              <button className="ofcad-btn" onClick={() => setModal('iconMenu', false)}>Chiudi</button>
            </div>
          </div>
        </div>
      )}

      {/* ==================== 2. INSERISCI / MODIFICA COMPONENTE (AEEDITCOMPONENT) ==================== */}
      {editingComp && (
        <div className="cad-modal-backdrop" onClick={() => setModal('editComponent', null)}>
          <div className="cad-modal modal-wide" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <span>INSERISCI / MODIFICA COMPONENTE — {SYMBOL_MAP[editingComp.symbolId]?.name || editingComp.symbolId}</span>
              <button onClick={() => setModal('editComponent', null)}>✕</button>
            </div>
            <div className="modal-body">
              <div className="form-row-2">
                <div className="form-group">
                  <label>Contrassegno componente (Tag IEC)</label>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <input type="text" value={cTag} onChange={(e) => setCTag(e.target.value)} />
                    {editingComp.role === 'child' && (
                      <select
                        value=""
                        onChange={(e) => e.target.value && setCTag(e.target.value)}
                        title="Collega a componente padre (Bobina / Relè)"
                      >
                        <option value="">Padre...</option>
                        {parentTagsList.map((p) => (
                          <option key={p.tag} value={p.tag}>
                            -{p.tag} ({p.desc})
                          </option>
                        ))}
                      </select>
                    )}
                  </div>
                </div>
                <div className="form-group">
                  <label>Valori Nominali (Rating)</label>
                  <input type="text" value={cRating} onChange={(e) => setCRating(e.target.value)} placeholder="es. 16A C 400V / 24VDC" />
                </div>
              </div>

              <div className="form-row-2">
                <div className="form-group">
                  <label>Codice Installazione (=)</label>
                  <input type="text" value={cInst} onChange={(e) => setCInst(e.target.value)} />
                </div>
                <div className="form-group">
                  <label>Codice Posizione (+)</label>
                  <input type="text" value={cLoc} onChange={(e) => setCLoc(e.target.value)} />
                </div>
              </div>

              <div className="form-row-2">
                <div className="form-group">
                  <label>Descrizione Riga 1</label>
                  <input type="text" value={cDesc1} onChange={(e) => setCDesc1(e.target.value)} />
                </div>
                <div className="form-group">
                  <label>Descrizione Riga 2</label>
                  <input type="text" value={cDesc2} onChange={(e) => setCDesc2(e.target.value)} />
                </div>
              </div>

              <div className="form-row-2">
                <div className="form-group">
                  <label>Produttore</label>
                  <input type="text" value={cMfr} onChange={(e) => setCMfr(e.target.value)} />
                </div>
                <div className="form-group">
                  <label>Codice Catalogo (BOM)</label>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <input type="text" value={cCat} onChange={(e) => setCCat(e.target.value)} />
                    <select
                      value=""
                      onChange={(e) => {
                        const found = project.catalog.find((c) => c.code === e.target.value);
                        if (found) {
                          setCCat(found.code);
                          setCMfr(found.manufacturer);
                          setCRating(found.rating);
                          if (!cDesc1) setCDesc1(found.description);
                        }
                      }}
                      title="Scegli articolo dal catalogo"
                    >
                      <option value="">Catalogo...</option>
                      {project.catalog.map((c) => (
                        <option key={c.code} value={c.code}>
                          {c.code} — {c.manufacturer}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              <div className="form-row-2">
                <div className="form-group">
                  <label>Pin / Morsetti (separati da virgola)</label>
                  <input type="text" value={cPins} onChange={(e) => setCPins(e.target.value)} />
                </div>
                {editingComp.role === 'signal' ? (
                  <div className="form-group">
                    <label>Codice Segnale Rinvio</label>
                    <input type="text" value={cSignal} onChange={(e) => setCSignal(e.target.value)} />
                  </div>
                ) : (
                  <div className="form-group">
                    <label>Riferimento Incrociato (Auto)</label>
                    <input type="text" value={editingComp.crossRefText || 'Nessun collegamento incrociato'} readOnly />
                  </div>
                )}
              </div>
            </div>
            <div className="modal-footer">
              <button
                className="ofcad-btn primary"
                onClick={() => {
                  const patch: Partial<ElectricalComponentEntity> = {
                    tag: cTag.trim() || editingComp.tag,
                    installation: cInst.trim(),
                    location: cLoc.trim(),
                    desc1: cDesc1.trim(),
                    desc2: cDesc2.trim(),
                    desc3: cDesc3.trim(),
                    manufacturer: cMfr.trim(),
                    catalogCode: cCat.trim(),
                    rating: cRating.trim(),
                    pins: cPins.split(',').map((p) => p.trim()).filter(Boolean),
                    signalCode: editingComp.role === 'signal' ? cSignal.trim() : editingComp.signalCode,
                  };
                  updateEntity(editingComp.id, patch);
                  runProjectCrossReferenceUpdate();
                  setModal('editComponent', null);
                }}
              >
                OK (Aggiorna & Rif. Incrociati)
              </button>
              <button className="ofcad-btn" onClick={() => setModal('editComponent', null)}>Annulla</button>
            </div>
          </div>
        </div>
      )}

      {/* ==================== 3. CREA / MODIFICA TIPO DI FILO (AEWIRETYPE) ==================== */}
      {modals.wireTypes && (
        <div className="cad-modal-backdrop" onClick={() => setModal('wireTypes', false)}>
          <div className="cad-modal modal-wide" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <span>CREA / MODIFICA TIPO DI FILO (LAYER FILI ELETTRICI)</span>
              <button onClick={() => setModal('wireTypes', false)}>✕</button>
            </div>
            <div className="modal-body">
              <table className="param-table">
                <thead>
                  <tr>
                    <th>Attivo</th>
                    <th>Layer Filo</th>
                    <th>Colore</th>
                    <th>Sezione</th>
                    <th>Tensione</th>
                    <th>Descrizione</th>
                  </tr>
                </thead>
                <tbody>
                  {project.wireTypes.map((wt) => (
                    <tr key={wt.id}>
                      <td>
                        <input
                          type="radio"
                          name="activeWt"
                          checked={project.activeWireTypeId === wt.id}
                          onChange={() => setActiveWireType(wt.id)}
                        />
                      </td>
                      <td><strong>{wt.layerName}</strong></td>
                      <td>
                        <input
                          type="color"
                          value={wt.color}
                          onChange={(e) => upsertWireType({ ...wt, color: e.target.value })}
                        />
                      </td>
                      <td>{wt.gauge}</td>
                      <td>{wt.voltage}</td>
                      <td>{wt.description}</td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <div className="form-row-2" style={{ marginTop: 12 }}>
                <div className="form-group">
                  <label>Nuovo Layer Filo</label>
                  <input type="text" value={newWtName} onChange={(e) => setNewWtName(e.target.value)} />
                </div>
                <div className="form-group">
                  <label>Descrizione</label>
                  <input type="text" value={newWtDesc} onChange={(e) => setNewWtDesc(e.target.value)} />
                </div>
                <div className="form-group">
                  <label>Sezione / Tensione</label>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <input type="text" value={newWtGauge} onChange={(e) => setNewWtGauge(e.target.value)} />
                    <input type="text" value={newWtVolt} onChange={(e) => setNewWtVolt(e.target.value)} />
                    <input type="color" value={newWtColor} onChange={(e) => setNewWtColor(e.target.value)} />
                  </div>
                </div>
                <div className="form-group" style={{ justifyContent: 'flex-end' }}>
                  <button
                    className="ofcad-btn primary"
                    onClick={() => {
                      const clean = newWtName.trim().toUpperCase().replace(/\s+/g, '_');
                      if (!clean) return;
                      const wt: WireTypeDef = {
                        id: clean,
                        layerName: clean,
                        description: newWtDesc.trim() || clean,
                        color: newWtColor,
                        gauge: newWtGauge,
                        voltage: newWtVolt,
                        lineWeight: 0.25,
                        prefix: clean.slice(0, 3),
                      };
                      upsertWireType(wt);
                      setActiveWireType(wt.id);
                    }}
                  >
                    + Aggiungi Tipo Filo
                  </button>
                </div>
              </div>
            </div>
            <div className="modal-footer">
              <button className="ofcad-btn primary" onClick={() => setModal('wireTypes', false)}>OK</button>
            </div>
          </div>
        </div>
      )}

      {/* ==================== 4. GENERATORE MODULI PLC PARAMETRICI (AEPLC) ==================== */}
      {modals.plcBuilder && (
        <div className="cad-modal-backdrop" onClick={() => setModal('plcBuilder', false)}>
          <div className="cad-modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <span>INSERISCI MODULO PLC PARAMETRICO</span>
              <button onClick={() => setModal('plcBuilder', false)}>✕</button>
            </div>
            <div className="modal-body">
              <div className="form-row-2">
                <div className="form-group">
                  <label>Sigla Modulo (Tag)</label>
                  <input type="text" value={plcTag} onChange={(e) => setPlcTag(e.target.value)} />
                </div>
                <div className="form-group">
                  <label>Tipo Modulo</label>
                  <select
                    value={plcType}
                    onChange={(e) => {
                      const t = e.target.value as PlcModuleEntity['moduleType'];
                      setPlcType(t);
                      setPlcStartAddr(t === 'DI' ? '%I1.0' : t === 'DO' ? '%Q1.0' : t === 'AI' ? '%IW10' : '%QW10');
                    }}
                  >
                    <option value="DI">DI — Ingressi Digitali 24VDC</option>
                    <option value="DO">DO — Uscite Digitali 24VDC</option>
                    <option value="AI">AI — Ingressi Analogici 4-20mA</option>
                    <option value="AO">AO — Uscite Analogiche 0-10V</option>
                  </select>
                </div>
                <div className="form-group">
                  <label>Rack / Slot</label>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <input type="number" min={0} value={plcRack} onChange={(e) => setPlcRack(Number(e.target.value) || 0)} />
                    <input type="number" min={1} value={plcSlot} onChange={(e) => setPlcSlot(Number(e.target.value) || 1)} />
                  </div>
                </div>
                <div className="form-group">
                  <label>Indirizzo Iniziale / Canali</label>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <input type="text" value={plcStartAddr} onChange={(e) => setPlcStartAddr(e.target.value)} />
                    <select value={plcCount} onChange={(e) => setPlcCount(Number(e.target.value))}>
                      <option value={4}>4 ch</option>
                      <option value={8}>8 ch</option>
                      <option value={12}>12 ch</option>
                    </select>
                  </div>
                </div>
              </div>
            </div>
            <div className="modal-footer">
              <button
                className="ofcad-btn primary"
                onClick={() => {
                  const prefixMatch = plcStartAddr.match(/^(.*?)(\d+)$/);
                  const basePrefix = prefixMatch ? prefixMatch[1] : `${plcStartAddr}.`;
                  const baseNum = prefixMatch ? parseInt(prefixMatch[2], 10) : 0;
                  const channels: PlcChannelDef[] = Array.from({ length: plcCount }, (_, idx) => ({
                    pin: `${plcType[0]}${idx}`,
                    address: `${basePrefix}${baseNum + idx}`,
                    desc: `${plcType === 'DI' ? 'Ingresso' : plcType === 'DO' ? 'Uscita' : 'Canale'} ${idx + 1}`,
                  }));
                  insertPlcModule({
                    tag: plcTag.trim() || getNextTagForFamily(documents, 'PLC'),
                    moduleType: plcType,
                    manufacturer: 'AutoLogic',
                    catalogCode: plcType === 'DO' ? 'OFC-PLC-DO8-24V' : 'OFC-PLC-DI8-24V',
                    rack: plcRack,
                    slot: plcSlot,
                    channels,
                  });
                }}
              >
                Inserisci Modulo PLC
              </button>
              <button className="ofcad-btn" onClick={() => setModal('plcBuilder', false)}>Annulla</button>
            </div>
          </div>
        </div>
      )}

      {/* ==================== 5. INSERISCI SCALA / GRIGLIA LADDER (AELADDER) ==================== */}
      {modals.ladderDialog && (
        <div className="cad-modal-backdrop" onClick={() => setModal('ladderDialog', false)}>
          <div className="cad-modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <span>INSERISCI SCALA / GRIGLIA DI RIFERIMENTO (LADDER)</span>
              <button onClick={() => setModal('ladderDialog', false)}>✕</button>
            </div>
            <div className="modal-body">
              <div className="form-group">
                <label>Stile schema</label>
                <select value={ladderStyle} onChange={(e) => setLadderStyle(e.target.value as 'iec' | 'nfpa')}>
                  <option value="iec">IEC 60617 Orizzontale (Barre +24V / 0V con Colonne)</option>
                  <option value="nfpa">NFPA / JIC Verticale (Ladder con Rung numerati 100..)</option>
                </select>
              </div>
              <div className="form-group">
                <label>Numero di Rung / Colonne</label>
                <input type="number" min={2} max={16} value={ladderRungs} onChange={(e) => setLadderRungs(Math.max(2, Math.min(16, Number(e.target.value) || 8)))} />
              </div>
            </div>
            <div className="modal-footer">
              <button className="ofcad-btn primary" onClick={() => insertLadderGrid(ladderStyle, ladderRungs, 48, 255)}>
                Inserisci Scala
              </button>
              <button className="ofcad-btn" onClick={() => setModal('ladderDialog', false)}>Annulla</button>
            </div>
          </div>
        </div>
      )}

      {/* ==================== 6. ELENCO SCHEMA -> LAYOUT QUADRO (AESCHEMLIST) ==================== */}
      {modals.panelList && (
        <div className="cad-modal-backdrop" onClick={() => setModal('panelList', false)}>
          <div className="cad-modal modal-xl" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <span>COMPONENTI SCHEMA PER ELENCO LAYOUT QUADRO 2D</span>
              <button onClick={() => setModal('panelList', false)}>✕</button>
            </div>
            <div className="modal-toolbar">
              <button
                className="ofcad-btn-sm"
                onClick={() => startPlacePanelFootprint({ tag: 'DIN', footprintKind: 'din_rail', width: 220, height: 10, label: 'Guida DIN 35mm' })}
              >
                + Guida DIN 35mm
              </button>
              <button
                className="ofcad-btn-sm"
                onClick={() => startPlacePanelFootprint({ tag: 'CAN', footprintKind: 'wire_duct', width: 240, height: 14, label: 'Canalina 40×60' })}
              >
                + Canalina 40×60
              </button>
              <button
                className="ofcad-btn-sm"
                onClick={() => startPlacePanelFootprint({ tag: 'ARMADIO', footprintKind: 'enclosure', width: 280, height: 230, label: 'ARMADIO IP55 600×800' })}
              >
                + Armadio 600×800
              </button>
              <span className="modal-count">{panelItems.length} componenti da quadro trovati nello schema</span>
            </div>
            <div className="modal-body" style={{ maxHeight: 380, overflowY: 'auto' }}>
              <table className="param-table">
                <thead>
                  <tr>
                    <th>Stato</th>
                    <th>Sigla</th>
                    <th>Rif.</th>
                    <th>Descrizione</th>
                    <th>Catalogo</th>
                    <th>Dimensioni (mm)</th>
                    <th>Azione</th>
                  </tr>
                </thead>
                <tbody>
                  {panelItems.map((it) => (
                    <tr key={it.tag}>
                      <td>{it.placed ? <span style={{ color: '#4ADE80' }}>✓ Posiz.</span> : <span style={{ color: '#FBBF24' }}>○ Da ins.</span>}</td>
                      <td><strong>-{it.tag}</strong></td>
                      <td><code>{it.sheetRef}</code></td>
                      <td>{it.desc}</td>
                      <td><code>{it.catalogCode || '—'}</code></td>
                      <td>{it.panelWidthMm} × {it.panelHeightMm}</td>
                      <td>
                        <button
                          className="ofcad-btn-sm"
                          onClick={() =>
                            startPlacePanelFootprint({
                              tag: it.tag,
                              footprintKind: it.footprintKind,
                              width: Math.max(12, Math.round(it.panelWidthMm * 0.45)),
                              height: Math.max(18, Math.round(it.panelHeightMm * 0.42)),
                              label: `-${it.tag}`,
                              catalogCode: it.catalogCode,
                              manufacturer: it.manufacturer,
                            })
                          }
                        >
                          Inserisci
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="modal-footer">
              <button className="ofcad-btn" onClick={() => setModal('panelList', false)}>Chiudi</button>
            </div>
          </div>
        </div>
      )}

      {/* ==================== 7. EDITOR MORSETTIERA (AETERMSTRIP) ==================== */}
      {modals.terminalStrip && reportsData && (
        <div className="cad-modal-backdrop" onClick={() => setModal('terminalStrip', false)}>
          <div className="cad-modal modal-wide" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <span>EDITOR MORSETTIERA (TERMINAL STRIP EDITOR)</span>
              <button onClick={() => setModal('terminalStrip', false)}>✕</button>
            </div>
            <div className="modal-body" style={{ maxHeight: 360, overflowY: 'auto' }}>
              <table className="param-table">
                <thead>
                  <tr>
                    {reportsData.terminals.headers.map((h) => <th key={h}>{h}</th>)}
                  </tr>
                </thead>
                <tbody>
                  {reportsData.terminals.rows.length === 0 ? (
                    <tr><td colSpan={6}>Nessun morsetto trovato negli schemi del progetto.</td></tr>
                  ) : (
                    reportsData.terminals.rows.map((r, i) => (
                      <tr key={i}>{r.map((cell, ci) => <td key={ci}>{cell}</td>)}</tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
            <div className="modal-footer">
              <button
                className="ofcad-btn primary"
                onClick={() =>
                  startPlacePanelFootprint({
                    tag: 'XT1',
                    footprintKind: 'terminal_strip',
                    width: Math.max(80, reportsData.terminals.rows.length * 14),
                    height: 26,
                    label: `MORSETTIERA -XT1 (${Math.max(4, reportsData.terminals.rows.length)} mors.)`,
                    terminalCount: Math.max(4, reportsData.terminals.rows.length),
                    catalogCode: 'OFC-TRM-2.5-GRY',
                  })
                }
              >
                Inserisci Grafica Morsettiera nel Quadro
              </button>
              <button className="ofcad-btn" onClick={() => setModal('terminalStrip', false)}>Chiudi</button>
            </div>
          </div>
        </div>
      )}

      {/* ==================== 8. GENERATORE RAPPORTI (AEREPORT — BOM / FILI / PLC / MORSETTI) ==================== */}
      {modals.reports && reportsData && (
        <div className="cad-modal-backdrop" onClick={() => setModal('reports', false)}>
          <div className="cad-modal modal-xl" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <span>GENERATORE RAPPORTI PROGETTO — {project.name}</span>
              <button onClick={() => setModal('reports', false)}>✕</button>
            </div>
            <div className="modal-toolbar" style={{ flexWrap: 'wrap' }}>
              {(
                [
                  ['bom', 'Distinta Materiali (BOM)'],
                  ['components', 'Componenti Schema'],
                  ['wireFromTo', 'Elenco Fili Da/A'],
                  ['plcIO', 'PLC I/O'],
                  ['terminals', 'Morsettiere'],
                ] as const
              ).map(([k, lbl]) => (
                <button
                  key={k}
                  className={`ofcad-btn-sm ${reportTab === k ? 'primary' : ''}`}
                  onClick={() => setReportTab(k)}
                >
                  {lbl} ({reportsData[k].rows.length})
                </button>
              ))}
            </div>
            <div className="modal-body" style={{ maxHeight: 380, overflowY: 'auto' }}>
              <table className="param-table">
                <thead>
                  <tr>
                    {reportsData[reportTab].headers.map((h) => <th key={h}>{h}</th>)}
                  </tr>
                </thead>
                <tbody>
                  {reportsData[reportTab].rows.map((r, i) => (
                    <tr key={i}>{r.map((cell, ci) => <td key={ci}>{cell}</td>)}</tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="modal-footer">
              <button
                className="ofcad-btn primary"
                onClick={() => {
                  const tbl = reportsData[reportTab];
                  insertReportTableOnSheet(tbl.title, tbl.headers, tbl.rows);
                }}
              >
                Inserisci Tabella sul Disegno
              </button>
              <button
                className="ofcad-btn"
                onClick={() => {
                  const tbl = reportsData[reportTab];
                  downloadTextFile(`${project.name}_${reportTab}.csv`, reportToCsv(tbl), 'text/csv;charset=utf-8');
                }}
              >
                Esporta CSV (Excel)
              </button>
              <button className="ofcad-btn" onClick={() => setModal('reports', false)}>Chiudi</button>
            </div>
          </div>
        </div>
      )}

      {/* ==================== 9. CONTROLLO ELETTRICO (AEAUDIT) ==================== */}
      {modals.audit && (
        <div className="cad-modal-backdrop" onClick={() => setModal('audit', false)}>
          <div className="cad-modal modal-xl" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <span>CONTROLLO ELETTRICO PROGETTO (ELECTRICAL AUDIT)</span>
              <button onClick={() => setModal('audit', false)}>✕</button>
            </div>
            <div className="modal-body" style={{ maxHeight: 400, overflowY: 'auto' }}>
              {auditIssues.length === 0 ? (
                <div style={{ padding: 18, color: '#4ADE80', fontWeight: 600 }}>
                  ✓ Nessun errore o anomalia rilevata su tutti i {documents.length} fogli del progetto!
                </div>
              ) : (
                <table className="param-table">
                  <thead>
                    <tr>
                      <th>Livello</th>
                      <th>Codice</th>
                      <th>Foglio</th>
                      <th>Dettaglio Diagnostica</th>
                      <th>Vai</th>
                    </tr>
                  </thead>
                  <tbody>
                    {auditIssues.map((iss) => (
                      <tr key={iss.id}>
                        <td>
                          <span style={{ color: iss.severity === 'error' ? '#EF4444' : iss.severity === 'warning' ? '#F59E0B' : '#38BDF8', fontWeight: 700 }}>
                            {iss.severity.toUpperCase()}
                          </span>
                        </td>
                        <td><code>{iss.code}</code></td>
                        <td>Fog. {iss.sheetNumber}</td>
                        <td>{iss.message}</td>
                        <td>
                          <button className="ofcad-btn-sm" onClick={() => jumpToEntityInSheet(iss.docId, iss.entityId)}>
                            Vai →
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
            <div className="modal-footer">
              <button className="ofcad-btn primary" onClick={() => setModal('audit', false)}>Chiudi</button>
            </div>
          </div>
        </div>
      )}

      {/* ==================== 10. RICERCA CATALOGO (AECATALOG) ==================== */}
      {modals.catalogBrowser && (
        <div className="cad-modal-backdrop" onClick={() => setModal('catalogBrowser', false)}>
          <div className="cad-modal modal-xl" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <span>RICERCA CATALOGO COMPONENTI (CATALOG BROWSER)</span>
              <button onClick={() => setModal('catalogBrowser', false)}>✕</button>
            </div>
            <div className="modal-toolbar">
              <input
                type="text"
                className="modal-search"
                placeholder="Cerca per codice, produttore, descrizione o famiglia (QF, KM, PS, PLC, M...)"
                value={catSearch}
                onChange={(e) => setCatSearch(e.target.value)}
                autoFocus
              />
              <span className="modal-count">{filteredCatalog.length} articoli</span>
            </div>
            <div className="modal-body" style={{ maxHeight: 330, overflowY: 'auto' }}>
              <table className="param-table">
                <thead>
                  <tr>
                    <th>Codice</th>
                    <th>Produttore</th>
                    <th>Fam.</th>
                    <th>Descrizione</th>
                    <th>Dati Nominali</th>
                    <th>Inserisci</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredCatalog.map((c) => (
                    <tr key={c.code}>
                      <td><code>{c.code}</code></td>
                      <td>{c.manufacturer}</td>
                      <td><strong>{c.familyPrefix}</strong></td>
                      <td>{c.description}</td>
                      <td>{c.rating}</td>
                      <td>
                        {c.symbolId ? (
                          <button
                            className="ofcad-btn-sm"
                            onClick={() => {
                              setModal('catalogBrowser', false);
                              startPlaceElectricalSymbol(c.symbolId!, {
                                catalogCode: c.code,
                                manufacturer: c.manufacturer,
                                rating: c.rating,
                                desc1: c.description.slice(0, 26).toUpperCase(),
                              });
                            }}
                          >
                            Inserisci
                          </button>
                        ) : (
                          <span style={{ opacity: 0.5 }}>—</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div className="form-row-2" style={{ marginTop: 12 }}>
                <input type="text" placeholder="Nuovo Codice (es. OFC-MCB-2P-20C)" value={newCatCode} onChange={(e) => setNewCatCode(e.target.value)} />
                <input type="text" placeholder="Produttore" value={newCatMfr} onChange={(e) => setNewCatMfr(e.target.value)} />
                <input type="text" placeholder="Descrizione articolo" value={newCatDesc} onChange={(e) => setNewCatDesc(e.target.value)} />
                <div style={{ display: 'flex', gap: 6 }}>
                  <input type="text" placeholder="Dati nominali" value={newCatRating} onChange={(e) => setNewCatRating(e.target.value)} />
                  <button
                    className="ofcad-btn-sm primary"
                    onClick={() => {
                      if (!newCatCode.trim()) return;
                      const item: CatalogItem = {
                        code: newCatCode.trim(),
                        manufacturer: newCatMfr.trim() || 'Custom',
                        familyPrefix: 'K',
                        symbolId: 'mcb_1p',
                        description: newCatDesc.trim() || newCatCode.trim(),
                        rating: newCatRating.trim(),
                        panelWidthMm: 36,
                        panelHeightMm: 85,
                      };
                      addCatalogItem(item);
                      setNewCatCode('');
                      setNewCatDesc('');
                    }}
                  >
                    + Salva
                  </button>
                </div>
              </div>
            </div>
            <div className="modal-footer">
              <button
                className="ofcad-btn"
                onClick={() => downloadTextFile('openfcad-electrical-catalog.json', JSON.stringify(project.catalog, null, 2), 'application/json')}
              >
                Esporta Catalogo (.json)
              </button>
              <button className="ofcad-btn" onClick={() => setModal('catalogBrowser', false)}>Chiudi</button>
            </div>
          </div>
        </div>
      )}

      {/* ==================== 11. PROPRIETÀ PROGETTO ELETTRICO ==================== */}
      {modals.projectProps && (
        <div className="cad-modal-backdrop" onClick={() => setModal('projectProps', false)}>
          <div className="cad-modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <span>PROPRIETÀ PROGETTO ELETTRICO</span>
              <button onClick={() => setModal('projectProps', false)}>✕</button>
            </div>
            <div className="modal-body">
              <div className="form-group">
                <label>Nome Progetto</label>
                <input type="text" value={pName} onChange={(e) => setPName(e.target.value)} />
              </div>
              <div className="form-group">
                <label>Descrizione</label>
                <input type="text" value={pDesc} onChange={(e) => setPDesc(e.target.value)} />
              </div>
              <div className="form-row-2">
                <div className="form-group">
                  <label>Commessa / Codice</label>
                  <input type="text" value={pCode} onChange={(e) => setPCode(e.target.value)} />
                </div>
                <div className="form-group">
                  <label>Normativa Grafica</label>
                  <select value={pStd} onChange={(e) => setPStd(e.target.value as any)}>
                    <option value="IEC-60617">IEC 60617 (Europeo / Italiano)</option>
                    <option value="NFPA-JIC">NFPA / JIC (Nord America)</option>
                  </select>
                </div>
              </div>
              <div className="form-group">
                <label>Cliente / Impianto</label>
                <input type="text" value={pCust} onChange={(e) => setPCust(e.target.value)} />
              </div>
            </div>
            <div className="modal-footer">
              <button
                className="ofcad-btn primary"
                onClick={() => {
                  updateElectricalProject({ name: pName.trim() || project.name, description: pDesc, customer: pCust, projectCode: pCode, standard: pStd });
                  setModal('projectProps', false);
                }}
              >
                Salva Proprietà
              </button>
              <button className="ofcad-btn" onClick={() => setModal('projectProps', false)}>Annulla</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
