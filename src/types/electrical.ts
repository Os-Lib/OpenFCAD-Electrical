import { EntityBase, Point2D } from './cad';

export type ElectricalStandard = 'IEC-60617' | 'NFPA-JIC';

export type ElectricalSymbolCategory =
  | 'Pulsanti e Comandi'
  | 'Interruttori e Protezioni'
  | 'Relè e Contattori'
  | 'Motori e Carichi'
  | 'Alimentazione e Terra'
  | 'Sensori e Finecorsa'
  | 'Morsetti e Frecce Segnale';

export interface SymbolPinDef {
  id: string; // default pin number, e.g. '1', '2', 'A1', 'A2', '13', '14'
  x: number; // local symbol coords (mm)
  y: number;
  side: 'top' | 'bottom' | 'left' | 'right';
}

export interface SymbolPrimitive {
  kind: 'line' | 'rect' | 'circle' | 'arc' | 'poly' | 'text';
  x1?: number;
  y1?: number;
  x2?: number;
  y2?: number;
  x?: number;
  y?: number;
  w?: number;
  h?: number;
  r?: number;
  a1?: number;
  a2?: number;
  pts?: [number, number][];
  text?: string;
  size?: number;
  fill?: boolean;
  dashed?: boolean;
}

export interface ElectricalSymbolDef {
  id: string;
  name: string;
  shortName: string;
  category: ElectricalSymbolCategory;
  familyPrefix: string; // IEC prefix: QF, KM, KA, SB, SA, M, FR, FU, QS, HL, PS, T, SQ, XT, PE
  role: 'parent' | 'child' | 'terminal' | 'signal';
  togglePairId?: string; // e.g. contact_no <-> contact_nc, pushbutton_no <-> pushbutton_nc
  defaultDesc1: string;
  defaultRating?: string;
  defaultCatalogCode?: string;
  width: number;
  height: number;
  panelFootprintKind: PanelFootprintKind;
  panelWidthMm: number;
  panelHeightMm: number;
  pins: SymbolPinDef[];
  primitives: SymbolPrimitive[];
}

export type PanelFootprintKind =
  | 'enclosure'
  | 'din_rail'
  | 'wire_duct'
  | 'breaker'
  | 'contactor'
  | 'relay'
  | 'psu'
  | 'plc'
  | 'terminal_strip'
  | 'pilot'
  | 'nameplate';

export interface WireTypeDef {
  id: string;
  layerName: string;
  description: string;
  color: string;
  gauge: string; // e.g. '2.5 mm²'
  voltage: string; // e.g. '400V AC'
  lineWeight: number;
  prefix: string; // e.g. 'L1', '24V', 'W'
}

export interface CatalogItem {
  code: string;
  manufacturer: string;
  familyPrefix: string;
  symbolId?: string;
  description: string;
  rating: string;
  panelWidthMm: number;
  panelHeightMm: number;
  unitPriceEur?: number;
}

export interface ElectricalComponentEntity extends EntityBase {
  type: 'elec_component';
  symbolId: string;
  category: ElectricalSymbolCategory;
  role: 'parent' | 'child' | 'terminal' | 'signal';
  tag: string;
  installation?: string; // e.g. '=IMP1'
  location?: string; // e.g. '+QE1'
  desc1?: string;
  desc2?: string;
  desc3?: string;
  manufacturer?: string;
  catalogCode?: string;
  rating?: string;
  pins: string[];
  position: Point2D;
  rotation: number; // radians
  scale: number;
  crossRefText?: string; // auto-generated e.g. '02.3 / 03.5'
  signalCode?: string; // for source/dest arrows
}

export interface ElectricalWireEntity extends EntityBase {
  type: 'elec_wire';
  start: Point2D;
  end: Point2D;
  wireTypeId: string;
  wireNumber?: string;
  wireNumberPos?: Point2D;
  gauge?: string;
  voltage?: string;
  startDot?: boolean;
  endDot?: boolean;
}

export interface PlcChannelDef {
  pin: string;
  address: string;
  desc: string;
}

export interface PlcModuleEntity extends EntityBase {
  type: 'elec_plc';
  tag: string;
  moduleType: 'DI' | 'DO' | 'AI' | 'AO' | 'CPU';
  manufacturer: string;
  catalogCode: string;
  rack: number;
  slot: number;
  position: Point2D;
  width: number;
  channelSpacing: number;
  channels: PlcChannelDef[];
}

export interface PanelFootprintEntity extends EntityBase {
  type: 'elec_panel';
  tag: string;
  footprintKind: PanelFootprintKind;
  position: Point2D; // top-left corner in mm
  width: number;
  height: number;
  rotation: number;
  label: string;
  catalogCode?: string;
  manufacturer?: string;
  balloonNumber?: number;
  terminalCount?: number;
}

export interface ElectricalProjectMeta {
  name: string;
  description: string;
  standard: ElectricalStandard;
  customer: string;
  projectCode: string;
  wireNumPrefix: string;
  activeWireTypeId: string;
  wireTypes: WireTypeDef[];
  catalog: CatalogItem[];
}

export interface ElectricalAuditIssue {
  id: string;
  severity: 'error' | 'warning' | 'info';
  code: string;
  message: string;
  docId: string;
  sheetNumber: string;
  entityId?: string;
  tag?: string;
}
