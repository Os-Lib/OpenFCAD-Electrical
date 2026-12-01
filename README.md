# OpenFCAD Electrical — CAD Elettrotecnico 2D/3D (IEC 60617 & NFPA)

**OpenFCAD Electrical** è una workstation desktop & web per la progettazione di **schemi elettrici unifilari/multifilari, automazione industriale, PLC I/O e layout quadri elettrici 2D** con interfaccia e flusso di lavoro a schede (`Progetto`, `Schema`, `Quadro`, `Rapporti`, `Importa/Esporta`, `Inizio`, `Annota`, `Vista`, `Output`), Gestore Progetto multifoglio, 14 lingue integrate + 79+ lingue ISO e installer nativi Windows `.exe` e macOS `.dmg`.

## Funzionalità Elettrotecniche Principali

- **Gestore Progetto Multifoglio (`GESTIONE PROGETTO`)**: gestione progetti composti da più fogli numerati con progetto dimostrativo industriale precaricato (`Quadro_Automazione_Motori`, 5 tavole complete).
- **Menu Icone IEC 60617 (`MENUICONE` / `AECOMPONENT`)**: libreria completa di simboli vettoriali standard (magnetotermici 1P/3P, sezionatori, fusibili, contattori/bobine, contatti NA/NC e 3P, relè termici, motori 3~/1~, alimentatori 24VDC, trasformatori, pulsanti, emergenza, selettori, spie, finecorsa, sensori, morsetti, frecce origine/destinazione) con **taglio automatico dei fili** all'inserimento.
- **Fili Intelligenti, Bus Trifase & Numerazione Automatica (`FILO`, `BUSMULTIPLO`, `NUMERIFILO`, `TIPOFILO`)**: instradamento ortogonale, nodi di giunzione automatici, 9 layer filo configurabili per tensione/sezione/colore e numerazione automatica per rete.
- **Riferimenti Incrociati Bobina ↔ Contatti (`RIFINCROCIATI` / `AEXREF`)** & **Alterna NA/NC (`AETOGGLENONC`)**: aggiornamento automatico `Foglio.Colonna` su tutti i fogli.
- **Moduli PLC Parametrici (`MODULOPLC` / `AEPLC`)** & **Scala Ladder (`SCALALADDER` / `AELADDER`)**.
- **Layout Quadro 2D (`ELENCOSCHEMA` / `AESCHEMLIST` + `MORSETTIERA`)**: inserimento ingombri in scala su guida DIN 35mm, canaline, armadi e morsettiere grafiche con pallinatura BOM.
- **Rapporti Automatici & Controllo Elettrico (`RAPPORTI` / `AEREPORT` + `AEAUDIT`)**: Distinta Materiali (`BOM`), Componenti Schema, Elenco Fili Da/A (`Wire From/To`), PLC I/O e Morsettiere esportabili in **Tabella CAD** e **CSV (Excel)** + audit automatico degli errori di progetto.

## Compilazione Installer `.exe` / `.dmg`

```bash
npm install
npm run dist:win   # Genera release/OpenFCAD-Electrical-Setup-2026.1.0.exe
npm run dist:mac   # Genera release/OpenFCAD-Electrical-2026.1.0-mac-*.dmg (su macOS / GitHub Actions)
```

## Licenza

Distribuito sotto licenza **MIT** — vedi [LICENSE](./LICENSE).
