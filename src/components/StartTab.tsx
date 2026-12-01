import React from 'react';
import { useCadStore } from '../store/useCadStore';
import { openCadFileDialog } from '../engine/fileIO';
import { IconMenuSvg, NewFileIcon, OpenFcadLogoIcon, OpenFolderIcon, PanelIcon } from './icons/CadIcons';

export const StartTab: React.FC = () => {
  const documents = useCadStore((s) => s.documents);
  const setActiveDoc = useCadStore((s) => s.setActiveDoc);
  const addElectricalSheet = useCadStore((s) => s.addElectricalSheet);
  const importDocumentContent = useCadStore((s) => s.importDocumentContent);
  const project = useCadStore((s) => s.electricalProject);

  const handleOpen = async () => {
    const res = await openCadFileDialog();
    if (res) importDocumentContent(res.name, res.content, res.filePath);
  };

  return (
    <div className="start-tab-page">
      <aside className="start-sidebar">
        <div className="start-brand">
          <OpenFcadLogoIcon size={32} />
          <div>
            <div className="start-brand-title">OpenFCAD Electrical</div>
            <div className="start-brand-sub">IEC 60617 • Schemi & Quadri</div>
          </div>
        </div>

        <button className="start-primary-btn" onClick={handleOpen}>
          <OpenFolderIcon size={18} />
          <span>Apri file (DXF / .ofcade.json)...</span>
        </button>

        <button className="start-secondary-btn" onClick={() => addElectricalSheet(undefined, 'schematic')}>
          <IconMenuSvg size={18} />
          <span>Nuovo Foglio Schema IEC</span>
        </button>

        <button className="start-secondary-btn" onClick={() => addElectricalSheet(undefined, 'panel')}>
          <PanelIcon size={18} />
          <span>Nuovo Foglio Quadro 2D</span>
        </button>

        <div className="start-nav-section">
          <div className="start-nav-label">Comandi rapidi Electrical</div>
          <div className="start-shortcuts-list">
            <div><kbd>MENUICONE</kbd> Simboli IEC 60617</div>
            <div><kbd>FILO</kbd> Filo ortogonale • <kbd>BUS3P</kbd> Bus 3P</div>
            <div><kbd>NUMERIFILO</kbd> Numerazione automatica</div>
            <div><kbd>PLC</kbd> Moduli PLC • <kbd>LADDER</kbd> Scala</div>
            <div><kbd>BOM</kbd> Rapporti CSV • <kbd>AEAUDIT</kbd> Audit</div>
            <div><kbd>ELENCOSCHEMA</kbd> Ingombri Quadro</div>
          </div>
        </div>
      </aside>

      <main className="start-main">
        <section className="start-section">
          <h2>Progetto Elettrico Attivo: {project.name}</h2>
          <p className="start-subtitle">
            {project.description} — Normativa {project.standard} ({documents.length} fogli interconnessi con riferimenti incrociati automatici).
          </p>

          <div className="start-cards-grid">
            {documents.map((d, i) => (
              <button key={d.id} className="start-card" onClick={() => setActiveDoc(d.id)}>
                <div className="start-card-preview">
                  <div style={{ fontSize: 28, color: d.sheetSection === 'panel' ? '#38BDF8' : '#F59E0B', fontWeight: 700 }}>
                    {d.sheetSection === 'panel' ? '⊞' : '⚡'} FOGLIO {d.sheetNumber || String(i + 1).padStart(2, '0')}
                  </div>
                </div>
                <div className="start-card-body">
                  <strong>{d.sheetTitle || d.name}</strong>
                  <span>{d.entities.filter((e) => e.type === 'elec_component' || e.type === 'elec_plc' || e.type === 'elec_panel').length} componenti • {d.entities.filter((e) => e.type === 'elec_wire').length} fili</span>
                </div>
              </button>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
};
