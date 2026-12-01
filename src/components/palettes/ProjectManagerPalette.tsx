import React, { useState } from 'react';
import { useCadStore } from '../../store/useCadStore';
import { runElectricalAudit } from '../../engine/electricalEngine';

export const ProjectManagerPalette: React.FC = () => {
  const show = useCadStore((s) => s.showProjectManager);
  const toggleProjectManager = useCadStore((s) => s.toggleProjectManager);
  const documents = useCadStore((s) => s.documents);
  const activeDocId = useCadStore((s) => s.activeDocId);
  const setActiveDoc = useCadStore((s) => s.setActiveDoc);
  const project = useCadStore((s) => s.electricalProject);
  const addElectricalSheet = useCadStore((s) => s.addElectricalSheet);
  const runProjectCrossReferenceUpdate = useCadStore((s) => s.runProjectCrossReferenceUpdate);
  const runAutoWireNumbering = useCadStore((s) => s.runAutoWireNumbering);
  const setActiveWireType = useCadStore((s) => s.setActiveWireType);
  const setModal = useCadStore((s) => s.setModal);

  const [expanded, setExpanded] = useState(true);

  if (!show) return null;

  const activeDoc = documents.find((d) => d.id === activeDocId) || null;
  const activeWt = project.wireTypes.find((w) => w.id === project.activeWireTypeId) || project.wireTypes[0];
  const compCount = activeDoc ? activeDoc.entities.filter((e) => e.type === 'elec_component' || e.type === 'elec_plc').length : 0;
  const wireCount = activeDoc ? activeDoc.entities.filter((e) => e.type === 'elec_wire').length : 0;
  const auditErrors = runElectricalAudit(documents).filter((i) => i.severity === 'error').length;

  return (
    <aside className="cad-palette pm-palette">
      <div className="palette-header">
        <span>GESTIONE PROGETTO</span>
        <button onClick={() => toggleProjectManager(false)} title="Chiudi Gestione Progetto">✕</button>
      </div>

      {/* Classic Electrical Project Manager Toolbar */}
      <div className="pm-toolbar">
        <button className="pm-tool-btn" onClick={() => addElectricalSheet(undefined, 'schematic')} title="Nuovo foglio schema elettrico">
          + Schema
        </button>
        <button className="pm-tool-btn" onClick={() => addElectricalSheet(undefined, 'panel')} title="Nuovo foglio Layout Quadro 2D">
          + Quadro
        </button>
        <button className="pm-tool-btn" onClick={runProjectCrossReferenceUpdate} title="Aggiorna riferimenti incrociati (AEXREF)">
          ↻ Rif.
        </button>
        <button className="pm-tool-btn" onClick={runAutoWireNumbering} title="Numerazione automatica fili (AEWIRENO)">
          # Fili
        </button>
        <button className="pm-tool-btn" onClick={() => setModal('projectProps', true)} title="Proprietà progetto elettrico">
          ⚙
        </button>
      </div>

      {/* Active Project Selector */}
      <div className="pm-project-box">
        <div className="pm-project-badge">
          <span className="pm-dot" />
          <span className="pm-project-name" title={`${project.name}.ofep`}>
            {project.name}.ofep
          </span>
        </div>
        <div className="pm-project-meta">
          <span>{project.standard}</span>
          <span>•</span>
          <span>{project.projectCode}</span>
        </div>
      </div>

      {/* Multi-Sheet Drawing Tree */}
      <div className="pm-tree">
        <button className="pm-tree-root" onClick={() => setExpanded(!expanded)}>
          <span>{expanded ? '▾' : '▸'}</span>
          <span>📁 {project.name} ({documents.length} fogli)</span>
        </button>

        {expanded && (
          <div className="pm-sheet-list">
            {documents.map((d, idx) => {
              const isAct = d.id === activeDocId;
              const num = d.sheetNumber || String(idx + 1).padStart(2, '0');
              const title = d.sheetTitle || d.name;
              const comps = d.entities.filter((e) => e.type === 'elec_component' || e.type === 'elec_plc' || e.type === 'elec_panel').length;
              return (
                <button
                  key={d.id}
                  className={`pm-sheet-item ${isAct ? 'active' : ''}`}
                  onClick={() => setActiveDoc(d.id)}
                  title={`${num} — ${title}`}
                >
                  <span className="pm-sheet-icon">{d.sheetSection === 'panel' ? '⊞' : '⚡'}</span>
                  <span className="pm-sheet-num">{num}</span>
                  <span className="pm-sheet-title">{title}</span>
                  <span className="pm-sheet-count">{comps}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Active Wire Type Quick Picker */}
      <div className="pm-section">
        <div className="pm-section-title">
          <span>TIPO DI FILO ATTIVO</span>
          <button className="pm-link-btn" onClick={() => setModal('wireTypes', true)}>Modifica...</button>
        </div>
        <div className="pm-wire-picker">
          <span className="color-chip" style={{ background: activeWt?.color || '#60A5FA' }} />
          <select
            value={project.activeWireTypeId}
            onChange={(e) => setActiveWireType(e.target.value)}
            title="Seleziona il tipo di filo per il comando FILO"
          >
            {project.wireTypes.map((wt) => (
              <option key={wt.id} value={wt.id}>
                {wt.layerName} ({wt.gauge})
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Sheet Details & Quick Audit Status (bottom of Project Manager) */}
      <div className="pm-details">
        <div className="pm-section-title">DETTAGLI FOGLIO</div>
        <div className="pm-detail-row">
          <span>Foglio attivo</span>
          <strong>{activeDoc ? `${activeDoc.sheetNumber || '01'} — ${activeDoc.sheetSection === 'panel' ? 'Quadro' : 'Schema'}` : 'Inizio'}</strong>
        </div>
        <div className="pm-detail-row">
          <span>Componenti</span>
          <strong>{compCount}</strong>
        </div>
        <div className="pm-detail-row">
          <span>Fili elettrici</span>
          <strong>{wireCount}</strong>
        </div>
        <div className="pm-detail-row">
          <span>Controllo elettrico</span>
          <button
            className={`pm-audit-pill ${auditErrors > 0 ? 'has-err' : 'ok'}`}
            onClick={() => setModal('audit', true)}
          >
            {auditErrors > 0 ? `${auditErrors} errori` : '0 errori ✓'}
          </button>
        </div>
      </div>
    </aside>
  );
};
