# Lumen Strike

Arcade spaziale HTML5 originale di **SAVAELYON**. Piloti una nave di luce e respingi ondate sempre più difficili di ombre: falene d'ombra, schegge veloci, divisori, sputatori e, ogni 5 ondate, il Guardiano.

Original HTML5 space arcade game by **SAVAELYON**. Pilot a ship of light and fight off increasingly difficult waves of shadows: shadow moths, fast shards, splitters, spitters and, every 5 waves, the Warden.

## Struttura / Structure

```
index.html        pagina del gioco / game page
css/style.css     stile di HUD e schermate / HUD and screen styles
js/audio.js       suoni ed effetti generati con WebAudio / sounds generated with WebAudio
js/game.js        logica di gioco e grafica canvas / game logic and canvas graphics
LICENSE           licenza / license
```

Nessuna dipendenza esterna, nessun CDN, nessun tracciamento. Grafica disegnata via codice, audio sintetizzato.
No external dependencies, no CDN, no tracking. Graphics drawn in code, audio synthesized.

## Come giocare / How to run

Aprire `index.html` in un browser moderno, oppure servire la cartella con un server statico (es. `python3 -m http.server`).
Open `index.html` in a modern browser, or serve the folder with any static server (e.g. `python3 -m http.server`).

| | PC | Mobile |
|---|---|---|
| Movimento / Move | WASD o frecce / or arrows | joystick virtuale a sinistra / virtual joystick on the left |
| Mira / Aim | mouse | automatica sul nemico più vicino / automatic, nearest enemy |
| Sparo / Shoot | clic o Spazio / click or Space | automatico / automatic |
| Dash | Shift | pulsante DASH / DASH button |
| Pausa / Pause | P o Esc | pulsante pausa / pause button |
| Audio | M | pulsante audio / sound button |

## Funzioni / Features

- Ondate crescenti con 5 tipi di nemici e un boss ogni 5 ondate / Rising waves with 5 enemy types and a boss every 5 waves
- Moltiplicatore combo, bonus di fine ondata / Combo multiplier, end-of-wave bonus
- Potenziamenti: scudo, triplo colpo, fuoco rapido, vita extra / Power-ups: shield, triple shot, rapid fire, extra life
- 3 vite, invulnerabilità temporanea dopo un colpo, dash con invulnerabilità / 3 lives, brief invulnerability after a hit, dash with invulnerability
- Record salvato in localStorage / Best score saved in localStorage
- Pausa automatica quando la scheda passa in secondo piano / Auto-pause when the tab is hidden
- Italiano / English (pulsante IT/EN)
- Pannello "Supporta il progetto" con indirizzi USDC, raggiungibile solo da menu, pausa e game over / "Support the project" panel with USDC addresses, reachable only from menu, pause and game over

## Personalizzazione / Customization

- Colori e stile delle schermate: `css/style.css`.
- Difficoltà: funzione `wavePlan(w)` e velocità dei nemici in `spawnEnemy()` in `js/game.js`.
- Indirizzi di donazione: `index.html`, sezione `screenSupport`.
- Lingua iniziale: `js/game.js`, variabile `lang`.
- Incorporare in un'altra pagina: `<iframe src=".../index.html" width="960" height="540" allow="autoplay"></iframe>` (solo con autorizzazione di SAVAELYON, vedi LICENSE).

## Licenza / License

© SAVAELYON, tutti i diritti riservati. Gioco gratuito, non open source. Vedi LICENSE.
© SAVAELYON, all rights reserved. Free to play, not open source. See LICENSE.
