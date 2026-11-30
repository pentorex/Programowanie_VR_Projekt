import * as THREE from 'three'
import { STAN_GRY } from './config.js'
import { stan, formatujCzas, sformatujTekstRekordu } from './state.js'

export function utworzUI(scena, kamera, akcjeMenu) {
  // --- PANEL MENU GŁÓWNEGO 3D ---
  const menuGrupa = new THREE.Group()
  menuGrupa.position.set(0, 1.38, -1.05)
  scena.add(menuGrupa)

  const menuCanvas = document.createElement('canvas')
  menuCanvas.width = 960
  menuCanvas.height = 540
  const menuCtx = menuCanvas.getContext('2d')
  const menuTekstura = new THREE.CanvasTexture(menuCanvas)

  const menuTloSiatka = new THREE.Mesh(
    new THREE.PlaneGeometry(0.96, 0.54),
    new THREE.MeshBasicMaterial({ map: menuTekstura, transparent: true })
  )
  menuGrupa.add(menuTloSiatka)

  const przyciskiMenu = []

  function utworzPrzyciskMenu(etykieta, kolorTla, kolorHover, yLokalne, akcja) {
    const canvas = document.createElement('canvas')
    canvas.width = 512
    canvas.height = 128
    const ctx = canvas.getContext('2d')
    const tekstura = new THREE.CanvasTexture(canvas)

    function rysuj(najechany) {
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      ctx.fillStyle = najechany ? kolorHover : kolorTla
      ctx.beginPath()
      ctx.roundRect(8, 8, canvas.width - 16, canvas.height - 16, 22)
      ctx.fill()

      ctx.lineWidth = 5
      ctx.strokeStyle = '#ffffff'
      ctx.stroke()

      ctx.font = 'bold 48px sans-serif'
      ctx.fillStyle = '#ffffff'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText(etykieta, canvas.width / 2, canvas.height / 2)
      tekstura.needsUpdate = true
    }

    rysuj(false)

    const siatka = new THREE.Mesh(
      new THREE.PlaneGeometry(0.44, 0.11),
      new THREE.MeshBasicMaterial({ map: tekstura, transparent: true })
    )
    siatka.position.set(0, yLokalne, 0.01)
    siatka.userData.rysuj = rysuj
    siatka.userData.akcja = akcja
    siatka.userData.najechany = false

    menuGrupa.add(siatka)
    przyciskiMenu.push(siatka)
    return siatka
  }

  function odswiezTloMenu() {
    menuCtx.clearRect(0, 0, menuCanvas.width, menuCanvas.height)

    menuCtx.fillStyle = 'rgba(16, 18, 28, 0.92)'
    menuCtx.beginPath()
    menuCtx.roundRect(16, 16, menuCanvas.width - 32, menuCanvas.height - 32, 28)
    menuCtx.fill()

    menuCtx.lineWidth = 4
    menuCtx.strokeStyle = '#4488ee'
    menuCtx.stroke()

    menuCtx.font = 'bold 54px sans-serif'
    menuCtx.fillStyle = '#ffffff'
    menuCtx.textAlign = 'center'
    menuCtx.textBaseline = 'top'
    menuCtx.fillText('SORTOWANIE KUL VR', menuCanvas.width / 2, 46)

    menuCtx.font = '25px sans-serif'
    menuCtx.fillStyle = '#b8c4d8'
    menuCtx.fillText('Trafienie w podświetlony przez drona pojemnik = -2.0s', menuCanvas.width / 2, 114)

    menuCtx.font = 'bold 28px sans-serif'
    menuCtx.fillStyle = '#00ffcc'
    menuCtx.fillText(sformatujTekstRekordu(), menuCanvas.width / 2, 446)

    menuTekstura.needsUpdate = true
  }

  utworzPrzyciskMenu('START', '#1f7a3f', '#2ba857', 0.03, akcjeMenu.naStart)
  utworzPrzyciskMenu('WYJŚCIE', '#8f2424', '#c43333', -0.11, akcjeMenu.naWyjscie)
  odswiezTloMenu()

  // --- HUD 3D NA ŚRODKU POLA WIDZENIA ---
  const hudCanvas = document.createElement('canvas')
  hudCanvas.width = 760
  hudCanvas.height = 340
  const hudCtx = hudCanvas.getContext('2d')
  const hudTekstura = new THREE.CanvasTexture(hudCanvas)

  const hudSiatka = new THREE.Mesh(
    new THREE.PlaneGeometry(0.52, 0.23),
    new THREE.MeshBasicMaterial({
      map: hudTekstura,
      transparent: true,
      depthTest: false,
      depthWrite: false
    })
  )
  hudSiatka.position.set(0, 0.09, -0.65)
  hudSiatka.renderOrder = 999
  kamera.add(hudSiatka)

  // --- STOPER W PRAWYM GÓRNYM ROGU ---
  const stoperCanvas = document.createElement('canvas')
  stoperCanvas.width = 360
  stoperCanvas.height = 110
  const stoperCtx = stoperCanvas.getContext('2d')
  const stoperTekstura = new THREE.CanvasTexture(stoperCanvas)

  const stoperSiatka = new THREE.Mesh(
    new THREE.PlaneGeometry(0.22, 0.068),
    new THREE.MeshBasicMaterial({
      map: stoperTekstura,
      transparent: true,
      depthTest: false,
      depthWrite: false
    })
  )
  stoperSiatka.position.set(0.32, 0.23, -0.65)
  stoperSiatka.renderOrder = 999
  stoperSiatka.visible = false
  kamera.add(stoperSiatka)

  let ostatniKluczStopera = ''

  function aktualizujStoperHUD() {
    if (stan.stanGry !== STAN_GRY.GRA) {
      stoperSiatka.visible = false
      ostatniKluczStopera = ''
      return
    }

    stoperSiatka.visible = true
    const bonusAktywny = stan.czasBonusuStopera > 0
    const tekstCzasu = bonusAktywny ? '-2.0s!' : formatujCzas(stan.czasRozgrywki)
    const klucz = `${tekstCzasu}_${bonusAktywny}`

    if (klucz === ostatniKluczStopera) return
    ostatniKluczStopera = klucz

    stoperCtx.clearRect(0, 0, stoperCanvas.width, stoperCanvas.height)

    stoperCtx.fillStyle = bonusAktywny ? 'rgba(60, 48, 10, 0.85)' : 'rgba(15, 15, 22, 0.72)'
    stoperCtx.beginPath()
    stoperCtx.roundRect(8, 8, stoperCanvas.width - 16, stoperCanvas.height - 16, 18)
    stoperCtx.fill()

    stoperCtx.lineWidth = 3
    stoperCtx.strokeStyle = bonusAktywny ? '#ffcc00' : 'rgba(0, 255, 204, 0.6)'
    stoperCtx.stroke()

    stoperCtx.font = 'bold 46px monospace'
    stoperCtx.fillStyle = bonusAktywny ? '#ffdd44' : '#00ffcc'
    stoperCtx.textAlign = 'center'
    stoperCtx.textBaseline = 'middle'
    stoperCtx.fillText(tekstCzasu, stoperCanvas.width / 2, stoperCanvas.height / 2 + 2)

    stoperTekstura.needsUpdate = true
  }

  function aktualizujHUD() {
    hudCtx.clearRect(0, 0, hudCanvas.width, hudCanvas.height)

    if (stan.stanGry === STAN_GRY.MENU) {
      hudTekstura.needsUpdate = true
      return
    }

    if (stan.stanGry === STAN_GRY.GRA) {
      if (stan.liczbaBledow === 0) {
        hudTekstura.needsUpdate = true
        return
      }

      hudCtx.fillStyle = 'rgba(15, 15, 22, 0.78)'
      hudCtx.beginPath()
      hudCtx.roundRect(16, 16, hudCanvas.width - 32, 165, 20)
      hudCtx.fill()

      hudCtx.textAlign = 'center'
      hudCtx.textBaseline = 'top'
      hudCtx.font = 'bold 92px sans-serif'
      hudCtx.fillStyle = '#ff3333'
      const znakiX = Array(stan.liczbaBledow).fill('X').join('  ')
      hudCtx.fillText(znakiX, hudCanvas.width / 2, 34)

      hudTekstura.needsUpdate = true
      return
    }

    hudCtx.fillStyle = 'rgba(14, 16, 26, 0.88)'
    hudCtx.beginPath()
    hudCtx.roundRect(14, 14, hudCanvas.width - 28, hudCanvas.height - 28, 22)
    hudCtx.fill()

    hudCtx.lineWidth = 4
    hudCtx.strokeStyle = stan.stanGry === STAN_GRY.WYGRANA ? '#33dd77' : '#ff4444'
    hudCtx.stroke()

    hudCtx.textAlign = 'center'
    hudCtx.textBaseline = 'top'

    if (stan.stanGry === STAN_GRY.WYGRANA) {
      hudCtx.font = 'bold 46px sans-serif'
      hudCtx.fillStyle = '#44ff88'
      hudCtx.fillText(
        stan.czyNowyRekord ? 'ZWYCIĘSTWO! - NOWY REKORD' : 'ZWYCIĘSTWO!',
        hudCanvas.width / 2,
        30
      )

      hudCtx.font = 'bold 28px sans-serif'
      hudCtx.fillStyle = '#ffffff'
      hudCtx.fillText(
        `Czas: ${formatujCzas(stan.czasRozgrywki)}   |   Błędy: ${stan.liczbaBledow}   |   Upuszczenia: ${stan.liczbaUpuszczen}`,
        hudCanvas.width / 2,
        106
      )

      hudCtx.font = '24px sans-serif'
      hudCtx.fillStyle = '#00ffcc'
      hudCtx.fillText(sformatujTekstRekordu(), hudCanvas.width / 2, 164)

      hudCtx.font = '24px sans-serif'
      hudCtx.fillStyle = '#cccccc'
      hudCtx.fillText('Klawisz R lub oba spusty = powrót do menu', hudCanvas.width / 2, 238)
    } else {
      hudCtx.font = 'bold 74px sans-serif'
      hudCtx.fillStyle = '#ff3333'
      hudCtx.fillText('X  X  X', hudCanvas.width / 2, 26)

      hudCtx.font = 'bold 38px sans-serif'
      hudCtx.fillStyle = '#ffffff'
      hudCtx.fillText('KONIEC GRY!', hudCanvas.width / 2, 118)

      hudCtx.font = '24px sans-serif'
      hudCtx.fillStyle = '#b8c4d8'
      hudCtx.fillText(
        `Czas: ${formatujCzas(stan.czasRozgrywki)}  |  Upuszczenia: ${stan.liczbaUpuszczen}`,
        hudCanvas.width / 2,
        176
      )

      hudCtx.font = '24px sans-serif'
      hudCtx.fillStyle = '#cccccc'
      hudCtx.fillText('Klawisz R lub oba spusty = powrót do menu', hudCanvas.width / 2, 238)
    }

    hudTekstura.needsUpdate = true
  }

  aktualizujHUD()

  return {
    menuGrupa,
    przyciskiMenu,
    stoperSiatka,
    odswiezTloMenu,
    aktualizujHUD,
    aktualizujStoperHUD
  }
}