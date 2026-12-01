import { CadDocument, CadEntity, Layer } from '../types/cad';
import {
  ElectricalComponentEntity,
  ElectricalWireEntity,
  PanelFootprintEntity,
  PlcModuleEntity,
} from '../types/electrical';
import { genId } from './math';
import { DEFAULT_WIRE_TYPES, SYMBOL_MAP } from './electricalSymbols';
import {
  autoNumberSheetWires,
  buildIecSheetBorderEntities,
  recalculateProjectCrossReferences,
  recomputeWireJunctionDots,
} from './electricalEngine';
import { createEmptyDocument } from './samples';

export function createElectricalLayers(): Layer[] {
  const baseLayers: Layer[] = [
    { id: 'lay_0', name: '0', color: '#FFFFFF', lineType: 'CONTINUOUS', lineWeight: 0.25, on: true, frozen: false, locked: false, plot: true, transparency: 0 },
    { id: 'lay_esym', name: 'E-SIMBOLI', color: '#F8FAFC', lineType: 'CONTINUOUS', lineWeight: 0.3, on: true, frozen: false, locked: false, plot: true, transparency: 0 },
    { id: 'lay_etag', name: 'E-SIGLE', color: '#FBBF24', lineType: 'CONTINUOUS', lineWeight: 0.2, on: true, frozen: false, locked: false, plot: true, transparency: 0 },
    { id: 'lay_exref', name: 'E-RIFERIMENTI', color: '#38BDF8', lineType: 'CONTINUOUS', lineWeight: 0.18, on: true, frozen: false, locked: false, plot: true, transparency: 0 },
    { id: 'lay_eframe', name: 'E-SQUADRATURA', color: '#64748B', lineType: 'CONTINUOUS', lineWeight: 0.25, on: true, frozen: false, locked: false, plot: true, transparency: 0 },
    { id: 'lay_epanel', name: 'E-QUADRO', color: '#CBD5E1', lineType: 'CONTINUOUS', lineWeight: 0.3, on: true, frozen: false, locked: false, plot: true, transparency: 0 },
    { id: 'lay_eplc', name: 'E-PLC', color: '#22D3EE', lineType: 'CONTINUOUS', lineWeight: 0.25, on: true, frozen: false, locked: false, plot: true, transparency: 0 },
  ];
  const wireLayers: Layer[] = DEFAULT_WIRE_TYPES.map((wt) => ({
    id: `lay_${wt.id}`,
    name: wt.layerName,
    color: wt.color,
    lineType: 'CONTINUOUS',
    lineWeight: wt.lineWeight,
    on: true,
    frozen: false,
    locked: false,
    plot: true,
    transparency: 0,
  }));
  return [...baseLayers, ...wireLayers];
}

function makeWire(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  wireTypeId: string,
  wireNumber?: string
): ElectricalWireEntity {
  const wt = DEFAULT_WIRE_TYPES.find((w) => w.id === wireTypeId) || DEFAULT_WIRE_TYPES[0];
  return {
    id: genId('wire'),
    type: 'elec_wire',
    layer: wt.layerName,
    color: wt.color,
    lineType: 'CONTINUOUS',
    lineTypeScale: 1,
    lineWeight: wt.lineWeight,
    start: { x: x1, y: y1 },
    end: { x: x2, y: y2 },
    wireTypeId: wt.id,
    wireNumber,
    gauge: wt.gauge,
    voltage: wt.voltage,
  };
}

function makeComp(
  symbolId: string,
  x: number,
  y: number,
  tag: string,
  extra: Partial<ElectricalComponentEntity> = {}
): ElectricalComponentEntity {
  const def = SYMBOL_MAP[symbolId]!;
  return {
    id: genId('ecomp'),
    type: 'elec_component',
    layer: 'E-SIMBOLI',
    color: '#F8FAFC',
    lineType: 'CONTINUOUS',
    lineTypeScale: 1,
    lineWeight: 0.3,
    symbolId,
    category: def.category,
    role: extra.role || def.role,
    tag,
    installation: '=IMP1',
    location: '+QE1',
    desc1: extra.desc1 ?? def.defaultDesc1,
    desc2: extra.desc2,
    manufacturer: extra.manufacturer || 'OpenElectra',
    catalogCode: extra.catalogCode ?? def.defaultCatalogCode,
    rating: extra.rating ?? def.defaultRating,
    pins: extra.pins || def.pins.map((p) => p.id),
    position: { x, y },
    rotation: extra.rotation || 0,
    scale: extra.scale || 1,
    signalCode: extra.signalCode,
  };
}

export function createEmptyElectricalSheet(
  sheetNumber: string,
  sheetTitle: string,
  projectName = 'Quadro_Automazione_Motori',
  section: 'schematic' | 'panel' = 'schematic'
): CadDocument {
  const frame = buildIecSheetBorderEntities(sheetNumber, sheetTitle, projectName);
  const baseDoc = createEmptyDocument(`${sheetNumber}_${sheetTitle.replace(/[^a-zA-Z0-9]+/g, '_').slice(0, 22)}.dwg`);
  return {
    ...baseDoc,
    id: genId('doc'),
    modified: false,
    sheetNumber,
    sheetTitle,
    sheetSection: section,
    drawingOriginX: 20,
    drawingColWidth: 38,
    entities: frame,
    layers: createElectricalLayers(),
    activeLayer: 'E-SIMBOLI',
    activeColor: 'ByLayer',
    activeLineType: 'ByLayer',
    activeLineWeight: -1,
    selectedIds: [],
    camera: {
      ...baseDoc.camera,
      panX: 70,
      panY: 640,
      zoom: 2.0,
      is3D: false,
      presetView: 'top',
      visualStyle: '2dwireframe',
    },
    activeSpace: 'model',
    layouts: [
      {
        id: 'layout_1',
        name: `Tavola_${sheetNumber}`,
        paperWidth: 420,
        paperHeight: 297,
        margin: 10,
        viewportCenter: { x: 210, y: 148 },
        viewportScale: 0.92,
        autoFit: true,
        titleBlockTitle: `${sheetNumber} — ${sheetTitle}`,
        titleBlockAuthor: 'Ufficio Tecnico Elettrico',
        titleBlockScaleText: '1:1 IEC 60617',
      },
    ],
    undoStack: [],
    redoStack: [],
    parametricVars: { PASSO_FASI: 16, PASSO_COLONNA: 38 },
    constraints: [],
  };
}

// Create the complete 5-sheet Industrial Automation Electrical Project ("Quadro_Automazione_Motori")
export function createIndustrialElectricalProject(): CadDocument[] {
  const projName = 'Quadro_Automazione_Motori';

  // ==================== FOGLIO 01: ALIMENTAZIONE GENERALE 400V / 24VDC ====================
  const s01 = createEmptyElectricalSheet('01', 'Alimentazione Generale 400V AC / 24V DC', projName, 'schematic');
  const e01: CadEntity[] = [...s01.entities];
  // Main 3P+N+PE incoming feeder on left -> QS1 -> QF0 -> horizontal bus bars L1/L2/L3/N/PE
  e01.push(
    makeWire(68, 266, 68, 234, 'W_400V_L1'),
    makeWire(84, 266, 84, 234, 'W_400V_L2'),
    makeWire(100, 266, 100, 234, 'W_400V_L3'),
    makeComp('disconnector_3p', 84, 220, 'QS1', { desc1: 'SEZIONATORE GENERALE', desc2: 'BLOCCOPORTA 63A', catalogCode: 'OFC-DISC-3P-63A' }),
    makeWire(68, 206, 68, 174, 'W_400V_L1'),
    makeWire(84, 206, 84, 174, 'W_400V_L2'),
    makeWire(100, 206, 100, 174, 'W_400V_L3'),
    makeComp('mcb_3p', 84, 160, 'QF0', { desc1: 'INTERRUTTORE GENERALE', desc2: '32A CURVA C', rating: '32A C 400V', catalogCode: 'OFC-MCB-3P-32C' }),
    // Horizontal main power bus bars to Sheet 02
    makeWire(68, 146, 68, 118, 'W_400V_L1'),
    makeWire(84, 146, 84, 106, 'W_400V_L2'),
    makeWire(100, 146, 100, 94, 'W_400V_L3'),
    makeWire(68, 118, 376, 118, 'W_400V_L1'),
    makeWire(84, 106, 376, 106, 'W_400V_L2'),
    makeWire(100, 94, 376, 94, 'W_400V_L3'),
    makeWire(52, 266, 52, 82, 'W_NEUTRO'),
    makeWire(52, 82, 376, 82, 'W_NEUTRO'),
    makeWire(36, 266, 36, 70, 'W_PE_TERRA'),
    makeWire(36, 70, 376, 70, 'W_PE_TERRA'),
    makeComp('ground_pe', 36, 56, 'PE1', { desc1: 'BARRA TERRA QUADRO' }),
    makeWire(36, 70, 36, 64, 'W_PE_TERRA'),
    // Source signal arrows to Sheet 02
    makeComp('src_arrow', 384, 118, 'SIG_L1', { signalCode: 'L1_400V', desc1: 'L1 400V' }),
    makeComp('src_arrow', 384, 106, 'SIG_L2', { signalCode: 'L2_400V', desc1: 'L2 400V' }),
    makeComp('src_arrow', 384, 94, 'SIG_L3', { signalCode: 'L3_400V', desc1: 'L3 400V' }),
    makeComp('src_arrow', 384, 70, 'SIG_PE', { signalCode: 'PE_BUS', desc1: 'PE' }),
    // Branch for 24VDC Power Supply (PS1) protected by QF3 + FU1
    makeWire(240, 118, 240, 234, 'W_230V_AC'),
    makeComp('mcb_1p', 240, 220, 'QF3', { desc1: 'PROT. ALIMENTATORE', rating: '10A C 230V', catalogCode: 'OFC-MCB-1P-10C' }),
    makeWire(240, 206, 240, 190, 'W_230V_AC'),
    makeWire(240, 190, 256, 190, 'W_230V_AC'),
    makeWire(256, 190, 256, 184, 'W_230V_AC'),
    makeWire(268, 82, 268, 184, 'W_NEUTRO'),
    makeWire(280, 70, 280, 184, 'W_PE_TERRA'),
    makeComp('psu_24v', 268, 166, 'PS1', { desc1: 'ALIMENTATORE 24VDC', desc2: '5A 120W AUSILIARI', manufacturer: 'VoltCore', catalogCode: 'OFC-PSU-24V-5A' }),
    // 24VDC output + fuse FU1 -> Source arrows to Sheet 03 & 04
    makeWire(258, 148, 258, 134, 'W_24V_DC'),
    makeWire(258, 134, 316, 134, 'W_24V_DC'),
    makeWire(316, 134, 316, 226, 'W_24V_DC'),
    makeComp('fuse_1p', 316, 212, 'FU1', { desc1: 'FUSIBILE +24VDC', rating: '6A gG', manufacturer: 'EuroFuse', catalogCode: 'OFC-FUSE-10x38-6A' }),
    makeWire(316, 198, 316, 184, 'W_24V_DC'),
    makeWire(316, 184, 376, 184, 'W_24V_DC'),
    makeWire(278, 148, 278, 162, 'W_0V_DC'),
    makeWire(278, 162, 376, 162, 'W_0V_DC'),
    makeComp('src_arrow', 384, 184, 'SIG_24V', { signalCode: '+24VDC', desc1: '+24VDC' }),
    makeComp('src_arrow', 384, 162, 'SIG_0V', { signalCode: '0VDC', desc1: '0VDC' })
  );
  s01.entities = recomputeWireJunctionDots(e01);

  // ==================== FOGLIO 02: POTENZA MOTORI & AVVIAMENTO DOL ====================
  const s02 = createEmptyElectricalSheet('02', 'Potenza Motori Trifase & Avviamento DOL', projName, 'schematic');
  const e02: CadEntity[] = [...s02.entities];
  // Destination arrows from Sheet 01 + 3P bus bars across top
  e02.push(
    makeComp('dest_arrow', 32, 260, 'DST_L1', { signalCode: 'L1_400V', desc1: 'L1' }),
    makeComp('dest_arrow', 32, 248, 'DST_L2', { signalCode: 'L2_400V', desc1: 'L2' }),
    makeComp('dest_arrow', 32, 236, 'DST_L3', { signalCode: 'L3_400V', desc1: 'L3' }),
    makeComp('dest_arrow', 32, 224, 'DST_PE', { signalCode: 'PE_BUS', desc1: 'PE' }),
    makeWire(40, 260, 360, 260, 'W_400V_L1'),
    makeWire(40, 248, 360, 248, 'W_400V_L2'),
    makeWire(40, 236, 360, 236, 'W_400V_L3'),
    makeWire(40, 224, 360, 224, 'W_PE_TERRA')
  );

  // Helper for complete 3P DOL motor branch at X center
  const addMotorStarter = (cx: number, num: number, desc: string, kw: string, mcbCat: string, ovrCat: string, motCat: string) => {
    const x1 = cx - 16, x2 = cx, x3 = cx + 16;
    e02.push(
      makeWire(x1, 260, x1, 208, 'W_400V_L1'),
      makeWire(x2, 248, x2, 208, 'W_400V_L2'),
      makeWire(x3, 236, x3, 208, 'W_400V_L3'),
      makeComp('mcb_3p', cx, 194, `QF${num}`, { desc1: `PROT. MOTORE M${num}`, desc2: desc, catalogCode: mcbCat }),
      makeWire(x1, 180, x1, 162, 'W_400V_L1'),
      makeWire(x2, 180, x2, 162, 'W_400V_L2'),
      makeWire(x3, 180, x3, 162, 'W_400V_L3'),
      makeComp('contact_3p', cx, 148, `KM${num}`, { role: 'child', desc1: `CONTATTORE M${num}` }),
      makeWire(x1, 134, x1, 118, 'W_400V_L1'),
      makeWire(x2, 134, x2, 118, 'W_400V_L2'),
      makeWire(x3, 134, x3, 118, 'W_400V_L3'),
      makeComp('overload_3p', cx, 104, `FR${num}`, { desc1: `TERMICO M${num}`, manufacturer: 'InduControl', catalogCode: ovrCat }),
      makeWire(x1, 90, x1, 80, 'W_400V_L1'),
      makeWire(x2, 90, x2, 80, 'W_400V_L2'),
      makeWire(x3, 90, x3, 80, 'W_400V_L3'),
      // Terminal strip XT1
      makeComp('terminal_1p', x1, 72, `XT1:${(num - 1) * 4 + 1}`, { desc1: `M${num} U1` }),
      makeComp('terminal_1p', x2, 72, `XT1:${(num - 1) * 4 + 2}`, { desc1: `M${num} V1` }),
      makeComp('terminal_1p', x3, 72, `XT1:${(num - 1) * 4 + 3}`, { desc1: `M${num} W1` }),
      makeComp('terminal_pe', cx + 30, 72, `XT1:${(num - 1) * 4 + 4}`, { desc1: `M${num} PE` }),
      makeWire(cx + 30, 224, cx + 30, 80, 'W_PE_TERRA'),
      makeWire(x1, 64, x1, 56, 'W_400V_L1'),
      makeWire(x2, 64, x2, 56, 'W_400V_L2'),
      makeWire(x3, 64, x3, 56, 'W_400V_L3'),
      makeWire(cx + 30, 64, cx + 30, 38, 'W_PE_TERRA'),
      makeWire(cx + 30, 38, cx + 20, 38, 'W_PE_TERRA'),
      makeComp('motor_3p', cx, 38, `M${num}`, { desc1: desc, rating: kw, manufacturer: 'DriveMotor', catalogCode: motCat })
    );
  };

  addMotorStarter(112, 1, 'POMPA MANDATA 1', '4 kW 400V', 'OFC-MCB-3P-16C', 'OFC-OVR-7-10A', 'OFC-MOT-3P-4KW');
  addMotorStarter(264, 2, 'VENTILATORE ESTR.', '2.2 kW 400V', 'OFC-MCB-3P-10C', 'OFC-OVR-4-6A', 'OFC-MOT-3P-2.2KW');
  s02.entities = recomputeWireJunctionDots(e02);

  // ==================== FOGLIO 03: CIRCUITO AUSILIARI COMANDO 24VDC ====================
  const s03 = createEmptyElectricalSheet('03', 'Circuito Ausiliari Comando 24V DC', projName, 'schematic');
  const e03: CadEntity[] = [...s03.entities];
  // Top +24VDC rail (y=260) and Bottom 0VDC rail (y=58)
  e03.push(
    makeComp('dest_arrow', 32, 260, 'DST_24V', { signalCode: '+24VDC', desc1: '+24VDC' }),
    makeComp('dest_arrow', 32, 58, 'DST_0V', { signalCode: '0VDC', desc1: '0VDC' }),
    makeWire(40, 260, 376, 260, 'W_24V_DC'),
    makeWire(40, 58, 376, 58, 'W_0V_DC'),
    // Rung 1 (x=76): Emergency stop SB0 -> feeds control rail
    makeWire(76, 260, 76, 240, 'W_24V_DC'),
    makeComp('estop_nc', 76, 226, 'SB0', { desc1: 'FUNGO EMERGENZA', manufacturer: 'PanelTech', catalogCode: 'OFC-ESTOP-2NC' }),
    makeWire(76, 212, 76, 200, 'W_24V_DC'),
    makeWire(76, 200, 340, 200, 'W_24V_DC'),
    // Column 2 (x=118): Pump 1 Start/Stop + Seal-in KM1 (x=154) -> FR1 NC -> Coil KM1
    makeWire(118, 200, 118, 190, 'W_24V_DC'),
    makeComp('pushbutton_nc', 118, 176, 'SB1', { desc1: 'ARRESTO POMPA 1', manufacturer: 'PanelTech', catalogCode: 'OFC-PB-NC-RED' }),
    makeWire(118, 162, 118, 152, 'W_24V_DC'),
    makeComp('pushbutton_no', 118, 138, 'SB2', { desc1: 'MARCIA POMPA 1', manufacturer: 'PanelTech', catalogCode: 'OFC-PB-NO-GRN' }),
    // Seal-in parallel contact KM1 NO at x=156
    makeWire(118, 156, 156, 156, 'W_24V_DC'),
    makeWire(156, 156, 156, 152, 'W_24V_DC'),
    makeComp('contact_no', 156, 138, 'KM1', { role: 'child', desc1: 'AUTORITENUTA KM1' }),
    makeWire(156, 124, 156, 120, 'W_24V_DC'),
    makeWire(118, 124, 118, 120, 'W_24V_DC'),
    makeWire(118, 120, 156, 120, 'W_24V_DC'),
    makeWire(118, 120, 118, 112, 'W_24V_DC'),
    makeComp('overload_nc', 118, 98, 'FR1', { role: 'child', desc1: 'TERMICO POMPA 1' }),
    makeWire(118, 84, 118, 82, 'W_24V_DC'),
    makeComp('coil_km', 118, 74, 'KM1', { desc1: 'CONTATTORE POMPA 1', manufacturer: 'InduControl', catalogCode: 'OFC-CNT-24DC-18A' }),
    makeWire(118, 60, 118, 58, 'W_0V_DC'),
    // Column 3 (x=214): Fan 2 Start/Stop + KM2 Coil
    makeWire(214, 200, 214, 190, 'W_24V_DC'),
    makeComp('selector_2p', 214, 176, 'SA1', { desc1: 'SELETTORE VENTILAT.', manufacturer: 'PanelTech', catalogCode: 'OFC-SEL-2P-NO' }),
    makeWire(214, 162, 214, 112, 'W_24V_DC'),
    makeComp('overload_nc', 214, 98, 'FR2', { role: 'child', desc1: 'TERMICO VENTILAT.' }),
    makeWire(214, 84, 214, 82, 'W_24V_DC'),
    makeComp('coil_km', 214, 74, 'KM2', { desc1: 'CONTATTORE VENTILAT.', manufacturer: 'InduControl', catalogCode: 'OFC-CNT-24DC-9A' }),
    makeWire(214, 60, 214, 58, 'W_0V_DC'),
    // Column 4 (x=290 & 340): Status Pilot Lights HL1 (Pump 1 Run) & HL2 (Fan 2 Run)
    makeWire(290, 200, 290, 152, 'W_24V_DC'),
    makeComp('contact_no', 290, 138, 'KM1', { role: 'child', desc1: 'SEGN. MARCIA M1', pins: ['23', '24'] }),
    makeWire(290, 124, 290, 88, 'W_24V_DC'),
    makeComp('pilot_light', 290, 74, 'HL1', { desc1: 'SPIA MARCIA POMPA 1', manufacturer: 'PanelTech', catalogCode: 'OFC-LED-24DC-GRN' }),
    makeWire(290, 60, 290, 58, 'W_0V_DC'),
    makeWire(340, 200, 340, 152, 'W_24V_DC'),
    makeComp('contact_no', 340, 138, 'KM2', { role: 'child', desc1: 'SEGN. MARCIA M2', pins: ['23', '24'] }),
    makeWire(340, 124, 340, 88, 'W_24V_DC'),
    makeComp('pilot_light', 340, 74, 'HL2', { desc1: 'SPIA MARCIA VENTIL.', manufacturer: 'PanelTech', catalogCode: 'OFC-LED-24DC-GRN' }),
    makeWire(340, 60, 340, 58, 'W_0V_DC'),
    // Forward 24VDC/0VDC to PLC Sheet 04
    makeComp('src_arrow', 384, 260, 'SIG_24V_PLC', { signalCode: '+24V_PLC', desc1: '+24V PLC' }),
    makeComp('src_arrow', 384, 58, 'SIG_0V_PLC', { signalCode: '0V_PLC', desc1: '0V PLC' })
  );
  s03.entities = recomputeWireJunctionDots(e03);

  // ==================== FOGLIO 04: INGRESSI / USCITE PLC ====================
  const s04 = createEmptyElectricalSheet('04', 'Moduli Ingressi / Uscite PLC (DI / DO)', projName, 'schematic');
  const e04: CadEntity[] = [...s04.entities];
  const plcDi: PlcModuleEntity = {
    id: genId('plc'),
    type: 'elec_plc',
    layer: 'E-PLC',
    color: '#22D3EE',
    lineType: 'CONTINUOUS',
    lineTypeScale: 1,
    lineWeight: 0.25,
    tag: 'PLC1',
    moduleType: 'DI',
    manufacturer: 'AutoLogic',
    catalogCode: 'OFC-PLC-DI8-24V',
    rack: 0,
    slot: 1,
    position: { x: 105, y: 245 },
    width: 72,
    channelSpacing: 22,
    channels: [
      { pin: 'I0', address: '%I0.0', desc: 'Stato Fungo Emergenza OK' },
      { pin: 'I1', address: '%I0.1', desc: 'Pulsante Marcia Ciclo' },
      { pin: 'I2', address: '%I0.2', desc: 'Finecorsa Cancello Chiuso' },
      { pin: 'I3', address: '%I0.3', desc: 'Sensore Livello Vasca Min' },
      { pin: 'I4', address: '%I0.4', desc: 'Sensore Livello Vasca Max' },
      { pin: 'I5', address: '%I0.5', desc: 'Feedback Termico Pompa 1' },
      { pin: 'I6', address: '%I0.6', desc: 'Feedback Termico Ventil.' },
      { pin: 'I7', address: '%I0.7', desc: 'Selettore Auto / Manuale' },
    ],
  };
  const plcDo: PlcModuleEntity = {
    id: genId('plc'),
    type: 'elec_plc',
    layer: 'E-PLC',
    color: '#38BDF8',
    lineType: 'CONTINUOUS',
    lineTypeScale: 1,
    lineWeight: 0.25,
    tag: 'PLC2',
    moduleType: 'DO',
    manufacturer: 'AutoLogic',
    catalogCode: 'OFC-PLC-DO8-24V',
    rack: 0,
    slot: 2,
    position: { x: 268, y: 245 },
    width: 72,
    channelSpacing: 22,
    channels: [
      { pin: 'Q0', address: '%Q0.0', desc: 'Consenso Marcia Pompa 1' },
      { pin: 'Q1', address: '%Q0.1', desc: 'Consenso Ventilatore' },
      { pin: 'Q2', address: '%Q0.2', desc: 'Elettrovalvola Carico' },
      { pin: 'Q3', address: '%Q0.3', desc: 'Relè Allarme Cumulativo' },
      { pin: 'Q4', address: '%Q0.4', desc: 'Spia Ciclo Automatico' },
      { pin: 'Q5', address: '%Q0.5', desc: 'Avvisatore Acustico' },
      { pin: 'Q6', address: '%Q0.6', desc: 'Riserva Uscita 1' },
      { pin: 'Q7', address: '%Q0.7', desc: 'Riserva Uscita 2' },
    ],
  };
  e04.push(
    makeComp('dest_arrow', 32, 260, 'DST_24V_P', { signalCode: '+24V_PLC', desc1: '+24VDC' }),
    makeComp('dest_arrow', 32, 50, 'DST_0V_P', { signalCode: '0V_PLC', desc1: '0VDC' }),
    makeWire(40, 260, 210, 260, 'W_24V_DC'),
    makeWire(40, 50, 388, 50, 'W_0V_DC'),
    plcDi,
    plcDo,
    // Field sensors connected to PLC1 inputs
    makeWire(54, 260, 54, 215, 'W_24V_DC'),
    makeComp('limit_no', 54, 201, 'SQ1', { desc1: 'FINECORSA CANCELLO', manufacturer: 'SensAuto', catalogCode: 'OFC-LIM-NO' }),
    makeWire(54, 187, 54, 183, 'W_SEGNALE'),
    makeWire(54, 183, 105, 183, 'W_SEGNALE'),
    // Output interface relay KA1 connected to PLC2 Q0
    makeWire(340, 227, 368, 227, 'W_SEGNALE'),
    makeWire(368, 227, 368, 174, 'W_SEGNALE'),
    makeComp('coil_ka', 368, 160, 'KA1', { desc1: 'RELÈ INTERF. POMPA', manufacturer: 'InduControl', catalogCode: 'OFC-RLY-24DC-6A' }),
    makeWire(368, 146, 368, 50, 'W_0V_DC')
  );
  s04.entities = recomputeWireJunctionDots(e04);

  // ==================== FOGLIO 05: LAYOUT QUADRO ELETTRICO 2D ====================
  const s05 = createEmptyElectricalSheet('05', 'Layout Quadro Elettrico 2D (Scala 1:5)', projName, 'panel');
  const e05: CadEntity[] = [...s05.entities];
  const addPanel = (
    tag: string,
    kind: PanelFootprintEntity['footprintKind'],
    x: number,
    y: number,
    w: number,
    h: number,
    label: string,
    extra: Partial<PanelFootprintEntity> = {}
  ): PanelFootprintEntity => ({
    id: genId('pnl'),
    type: 'elec_panel',
    layer: 'E-QUADRO',
    color: '#CBD5E1',
    lineType: 'CONTINUOUS',
    lineTypeScale: 1,
    lineWeight: 0.25,
    tag,
    footprintKind: kind,
    position: { x, y },
    width: w,
    height: h,
    rotation: 0,
    label,
    ...extra,
  });

  // Cabinet enclosure + wiring ducts + 3 DIN rails + real scaled components
  e05.push(
    addPanel('ARMADIO', 'enclosure', 60, 270, 280, 230, 'ARMADIO IP55 600×800×250mm'),
    // Horizontal & vertical wiring ducts
    addPanel('CAN1', 'wire_duct', 76, 256, 248, 14, 'Canalina 40×60'),
    addPanel('CAN2', 'wire_duct', 76, 194, 248, 14, 'Canalina 40×60'),
    addPanel('CAN3', 'wire_duct', 76, 130, 248, 14, 'Canalina 40×60'),
    addPanel('CAN4', 'wire_duct', 76, 62, 248, 14, 'Canalina 40×60'),
    // 3x 35mm DIN Rails
    addPanel('DIN1', 'din_rail', 82, 224, 236, 10, 'Guida DIN 35mm'),
    addPanel('DIN2', 'din_rail', 82, 160, 236, 10, 'Guida DIN 35mm'),
    addPanel('DIN3', 'din_rail', 82, 92, 236, 10, 'Guida DIN 35mm'),
    // Row 1 (Power & Breakers): QS1, QF0, QF1, QF2, QF3, FU1, PS1
    addPanel('QS1', 'breaker', 88, 238, 30, 38, '-QS1 63A', { catalogCode: 'OFC-DISC-3P-63A', balloonNumber: 1 }),
    addPanel('QF0', 'breaker', 124, 236, 24, 34, '-QF0 32A', { catalogCode: 'OFC-MCB-3P-32C', balloonNumber: 2 }),
    addPanel('QF1', 'breaker', 152, 236, 24, 34, '-QF1 16A', { catalogCode: 'OFC-MCB-3P-16C', balloonNumber: 3 }),
    addPanel('QF2', 'breaker', 180, 236, 24, 34, '-QF2 10A', { catalogCode: 'OFC-MCB-3P-10C', balloonNumber: 4 }),
    addPanel('QF3', 'breaker', 208, 236, 12, 34, '-QF3', { catalogCode: 'OFC-MCB-1P-10C', balloonNumber: 5 }),
    addPanel('FU1', 'breaker', 224, 235, 12, 32, '-FU1', { catalogCode: 'OFC-FUSE-10x38-6A', balloonNumber: 6 }),
    addPanel('PS1', 'psu', 252, 240, 34, 42, '-PS1 24VDC 5A', { catalogCode: 'OFC-PSU-24V-5A', balloonNumber: 7 }),
    // Row 2 (Contactors, Overloads, PLC): KM1+FR1, KM2+FR2, KA1, PLC1, PLC2
    addPanel('KM1', 'contactor', 90, 174, 24, 36, '-KM1 18A', { catalogCode: 'OFC-CNT-24DC-18A', balloonNumber: 8 }),
    addPanel('FR1', 'relay', 118, 170, 22, 28, '-FR1', { catalogCode: 'OFC-OVR-7-10A', balloonNumber: 9 }),
    addPanel('KM2', 'contactor', 148, 174, 24, 36, '-KM2 9A', { catalogCode: 'OFC-CNT-24DC-9A', balloonNumber: 10 }),
    addPanel('FR2', 'relay', 176, 170, 22, 28, '-FR2', { catalogCode: 'OFC-OVR-4-6A', balloonNumber: 11 }),
    addPanel('KA1', 'relay', 208, 172, 12, 32, '-KA1', { catalogCode: 'OFC-RLY-24DC-6A', balloonNumber: 12 }),
    addPanel('PLC1', 'plc', 236, 176, 26, 40, '-PLC1 DI8', { catalogCode: 'OFC-PLC-DI8-24V', balloonNumber: 13 }),
    addPanel('PLC2', 'plc', 266, 176, 26, 40, '-PLC2 DO8', { catalogCode: 'OFC-PLC-DO8-24V', balloonNumber: 14 }),
    // Row 3 (Terminal Strip XT1 — 12 terminals)
    addPanel('XT1', 'terminal_strip', 96, 104, 150, 26, 'MORSETTIERA -XT1 (1..12)', { terminalCount: 12, catalogCode: 'OFC-TRM-2.5-GRY', balloonNumber: 15 })
  );
  s05.entities = e05;

  // Run automatic wire numbering on schematic sheets & recalculate project-wide cross-references!
  const sheets = [
    autoNumberSheetWires(s01, DEFAULT_WIRE_TYPES),
    autoNumberSheetWires(s02, DEFAULT_WIRE_TYPES),
    autoNumberSheetWires(s03, DEFAULT_WIRE_TYPES),
    autoNumberSheetWires(s04, DEFAULT_WIRE_TYPES),
    s05,
  ];
  return recalculateProjectCrossReferences(sheets);
}
