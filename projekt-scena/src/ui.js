import * as THREE from 'three'
import { STAN_GRY, POZIOM_TRUDNOSCI } from './config.js'
import { stan, formatujCzas, sformatujTekstRekordu } from './state.js'

const EKRAN_MENU = {
  GLOWNE: 'GLOWNE',
  POZIOMY: 'POZIOMY'
}

/**
 * Buduje dwuwymiarowe interfejsy renderowane na teksturach CanvasTexture w przestrzeni 3D:
 * - przestrzenny panel menu głównego i wyboru poziomu trudności,
 * - centralny HUD komunikatów błędów oraz podsumowania rundy podpięty do kamery,
 * - stoper / minutnik w prawym górnym rogu pola widzenia,
 * - dookólny radar strzałek kierunkowych wskazujących nieposortowane kule poza wzrokiem gracza.
 */
export function utworzUI(scena, kamera, akcjeMenu) {
  let aktualnyEkranMenu = EKRAN_MENU.GLOWNE

  // Przestrzenny panel menu głównego 3D
  const menuGrupa = new THREE.Group()
  menuGrupa.position.set(0, 1.38, -1.05)
  scena.add(menuGrupa)

  const menuCanvas = document.createElement('canvas')
  menuCanvas.width = 960
  menuCanvas.height = 560
  const menuCtx = menuCanvas.getContext('2d')
  const menuTekstura = new THREE.CanvasTexture(menuCanvas)

  const menuTloSiatka = new THREE.Mesh(
    new THREE.PlaneGeometry(0.96, 0.56),
    new THREE.MeshBasicMaterial({ map: menuTekstura, transparent: true })
  )
  menuGrupa.add(menuTloSiatka)

  const przyciskiGlowne = []
  const przyciskiPoziomow = []
  const aktywnePrzyciskiMenu = []

  /**
   * Tworzy interaktywny przycisk 3D na panelu menu wraz z dynamicznym odrysowywaniem stanu najazdu.
   */
  function utworzPrzyciskMenu(etykieta, kolorTla, kolorHover, yLokalne, akcja, docelowaLista) {
    const canvas = document.createElement('canvas')
    canvas.width = 560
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

      ctx.font = 'bold 42px sans-serif'
      ctx.fillStyle = '#ffffff'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText(etykieta, canvas.width / 2, canvas.height / 2)
      tekstura.needsUpdate = true
    }

    rysuj(false)

    const siatka = new THREE.Mesh(
      new THREE.PlaneGeometry(0.48, 0.105),
      new THREE.MeshBasicMaterial({ map: tekstura, transparent: true })
    )
    siatka.position.set(0, yLokalne, 0.01)
    siatka.userData.rysuj = rysuj
    siatka.userData.akcja = akcja
    siatka.userData.najechany = false

    menuGrupa.add(siatka)
    docelowaLista.push(siatka)
    return siatka
  }

  /**
   * Przełącza widoczność podwidoków menu (ekran startowy vs wybór poziomu trudności)
   * i aktualizuje listę przycisków aktywnych dla raycastingu.
   */
  function przelaczEkranMenu(nowyEkran) {
    aktualnyEkranMenu = nowyEkran
    aktywnePrzyciskiMenu.length = 0

    przyciskiGlowne.forEach((b) => {
      b.visible = nowyEkran === EKRAN_MENU.GLOWNE
      b.userData.najechany = false
      b.userData.rysuj(false)
      if (b.visible) aktywnePrzyciskiMenu.push(b)
    })

    przyciskiPoziomow.forEach((b) => {
      b.visible = nowyEkran === EKRAN_MENU.POZIOMY
      b.userData.najechany = false
      b.userData.rysuj(false)
      if (b.visible) aktywnePrzyciskiMenu.push(b)
    })

    odswiezTloMenu()
  }

  /**
   * Renderuje tło panelu menu wraz z aktualnymi rekordami zapisanymi w stanie gry.
   */
  function odswiezTloMenu() {
    menuCtx.clearRect(0, 0, menuCanvas.width, menuCanvas.height)

    menuCtx.fillStyle = 'rgba(16, 18, 28, 0.92)'
    menuCtx.beginPath()
    menuCtx.roundRect(16, 16, menuCanvas.width - 32, menuCanvas.height - 32, 28)
    menuCtx.fill()

    menuCtx.lineWidth = 4
    menuCtx.strokeStyle = '#4488ee'
    menuCtx.stroke()

    menuCtx.font = 'bold 52px sans-serif'
    menuCtx.fillStyle = '#ffffff'
    menuCtx.textAlign = 'center'
    menuCtx.textBaseline = 'top'
    menuCtx.fillText('SORTOWANIE KUL VR', menuCanvas.width / 2, 40)

    menuCtx.font = '25px sans-serif'
    menuCtx.fillStyle = '#b8c4d8'

    if (aktualnyEkranMenu === EKRAN_MENU.GLOWNE) {
      menuCtx.fillText('Trafienie w podświetlony przez drona pojemnik = -2.0s', menuCanvas.width / 2, 106)

      menuCtx.font = 'bold 26px sans-serif'
      menuCtx.fillStyle = '#44ff88'
      menuCtx.fillText(sformatujTekstRekordu(POZIOM_TRUDNOSCI.LATWY), menuCanvas.width / 2, 434)

      menuCtx.fillStyle = '#ffaa44'
      menuCtx.fillText(sformatujTekstRekordu(POZIOM_TRUDNOSCI.TRUDNY), menuCanvas.width / 2, 476)
    } else {
      menuCtx.fillText('Wybierz poziom trudności rozgrywki', menuCanvas.width / 2, 106)
    }

    menuTekstura.needsUpdate = true
  }

  utworzPrzyciskMenu(
    'START',
    '#1f7a3f',
    '#2ba857',
    0.045,
    () => przelaczEkranMenu(EKRAN_MENU.POZIOMY),
    przyciskiGlowne
  )
  utworzPrzyciskMenu(
    'WYJŚCIE',
    '#8f2424',
    '#c43333',
    -0.085,
    akcjeMenu.naWyjscie,
    przyciskiGlowne
  )

  utworzPrzyciskMenu(
    'ŁATWY (6 kul)',
    '#1f7a3f',
    '#2ba857',
    0.075,
    () => akcjeMenu.naWyborPoziomu(POZIOM_TRUDNOSCI.LATWY),
    przyciskiPoziomow
  )
  utworzPrzyciskMenu(
    'TRUDNY (8 kul / 45s)',
    '#b35900',
    '#e07000',
    -0.055,
    () => akcjeMenu.naWyborPoziomu(POZIOM_TRUDNOSCI.TRUDNY),
    przyciskiPoziomow
  )
  utworzPrzyciskMenu(
    'POWRÓT',
    '#3b4458',
    '#52607a',
    -0.185,
    () => przelaczEkranMenu(EKRAN_MENU.GLOWNE),
    przyciskiPoziomow
  )

  przelaczEkranMenu(EKRAN_MENU.GLOWNE)

  // Centralny HUD komunikatów błędów i ekranu podsumowania (podpięty bezpośrednio do kamery)
  const hudCanvas = document.createElement('canvas')
  hudCanvas.width = 760
  hudCanvas.height = 350
  const hudCtx = hudCanvas.getContext('2d')
  const hudTekstura = new THREE.CanvasTexture(hudCanvas)

  const hudSiatka = new THREE.Mesh(
    new THREE.PlaneGeometry(0.52, 0.24),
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

  // Prawy górny licznik czasu rozgrywki (stoper lub minutnik)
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

  // Dookólny radar kierunkowy dla kul znajdujących się poza stożkiem widzenia gracza
  const radarCanvas = document.createElement('canvas')
  radarCanvas.width = 512
  radarCanvas.height = 512
  const radarCtx = radarCanvas.getContext('2d')
  const radarTekstura = new THREE.CanvasTexture(radarCanvas)

  const radarSiatka = new THREE.Mesh(
    new THREE.PlaneGeometry(0.46, 0.46),
    new THREE.MeshBasicMaterial({
      map: radarTekstura,
      transparent: true,
      depthTest: false,
      depthWrite: false
    })
  )
  radarSiatka.position.set(0, 0, -0.65)
  radarSiatka.renderOrder = 998
  radarSiatka.visible = false
  kamera.add(radarSiatka)

  const lokalnaPozycjaKuli = new THREE.Vector3()
  const PROG_KATA_WIDZENIA = THREE.MathUtils.degToRad(42)

  /**
   * Rzutuje pozycje nieposortowanych kul do lokalnego układu współrzędnych głowy gracza (`kamera`)
   * i rysuje na obwodzie HUD groty strzałek wskazujące kierunek do kul poza polem widzenia.
   */
  function aktualizujRadarKul(obiektyKul, kontroler0, kontroler1) {
    if (stan.stanGry !== STAN_GRY.GRA) {
      radarSiatka.visible = false
      return
    }

    kamera.updateMatrixWorld(true)
    radarCtx.clearRect(0, 0, radarCanvas.width, radarCanvas.height)

    const srodek = radarCanvas.width / 2
    const promienOkregu = 216
    let liczbaWskaznikow = 0

    for (const kula of obiektyKul) {
      if (!kula.userData.aktywna || kula.userData.zaliczona) continue
      if (kontroler0?.userData.trzymany === kula || kontroler1?.userData.trzymany === kula) continue

      lokalnaPozycjaKuli.copy(kula.position)
      kamera.worldToLocal(lokalnaPozycjaKuli)

      const katOdPrzodu = Math.atan2(
        Math.hypot(lokalnaPozycjaKuli.x, lokalnaPozycjaKuli.y),
        -lokalnaPozycjaKuli.z
      )

      if (katOdPrzodu <= PROG_KATA_WIDZENIA) continue

      liczbaWskaznikow++

      const katNaHUD = Math.atan2(-lokalnaPozycjaKuli.y, lokalnaPozycjaKuli.x)
      const px = srodek + Math.cos(katNaHUD) * promienOkregu
      const py = srodek + Math.sin(katNaHUD) * promienOkregu

      const czyZaPlecami = lokalnaPozycjaKuli.z > 0
      const skalaStrzalki = kula.userData.rozmiar === 'duzy' ? 1.2 : 0.88
      const kolorWypelnienia = kula.userData.kolor === 'czerwony' ? '#ff4444' : '#4499ff'

      radarCtx.save()
      radarCtx.translate(px, py)
      radarCtx.rotate(katNaHUD)
      radarCtx.scale(skalaStrzalki, skalaStrzalki)

      radarCtx.beginPath()
      radarCtx.moveTo(18, 0)
      radarCtx.lineTo(-12, -12)
      radarCtx.lineTo(-6, 0)
      radarCtx.lineTo(-12, 12)
      radarCtx.closePath()

      radarCtx.fillStyle = kolorWypelnienia
      radarCtx.fill()

      radarCtx.lineWidth = czyZaPlecami ? 3.2 : 2.0
      radarCtx.strokeStyle = czyZaPlecami ? '#ffdd44' : '#ffffff'
      radarCtx.stroke()
      radarCtx.restore()
    }

    radarSiatka.visible = liczbaWskaznikow > 0
    if (radarSiatka.visible) {
      radarTekstura.needsUpdate = true
    }
  }

  let ostatniKluczStopera = ''

  /**
   * Odświeża teksturę zegara gry (z buforowaniem klucza stanu, aby uniknąć zbędnych uploadów GPU).
   */
  function aktualizujStoperHUD() {
    if (stan.stanGry !== STAN_GRY.GRA) {
      stoperSiatka.visible = false
      ostatniKluczStopera = ''
      return
    }

    stoperSiatka.visible = true
    const czyTrybOdliczania = stan.pozostalyCzas !== null
    const wyswietlanyCzas = czyTrybOdliczania ? stan.pozostalyCzas : stan.czasRozgrywki
    const maloCzasu = czyTrybOdliczania && stan.pozostalyCzas <= 10.0
    const bonusAktywny = stan.czasBonusuStopera > 0
    const karaAktywna = stan.czasKaryStopera > 0

    let tekstCzasu = formatujCzas(wyswietlanyCzas)
    if (karaAktywna) {
      tekstCzasu = czyTrybOdliczania ? '-5.0s!' : '+5.0s!'
    } else if (bonusAktywny) {
      tekstCzasu = czyTrybOdliczania ? '+2.0s!' : '-2.0s!'
    }

    const klucz = `${tekstCzasu}_${bonusAktywny}_${karaAktywna}_${maloCzasu}`
    if (klucz === ostatniKluczStopera) return
    ostatniKluczStopera = klucz

    stoperCtx.clearRect(0, 0, stoperCanvas.width, stoperCanvas.height)

    stoperCtx.fillStyle = karaAktywna || maloCzasu
      ? 'rgba(75, 14, 14, 0.88)'
      : bonusAktywny
        ? 'rgba(60, 48, 10, 0.85)'
        : 'rgba(15, 15, 22, 0.72)'
    stoperCtx.beginPath()
    stoperCtx.roundRect(8, 8, stoperCanvas.width - 16, stoperCanvas.height - 16, 18)
    stoperCtx.fill()

    stoperCtx.lineWidth = 3
    stoperCtx.strokeStyle = karaAktywna || maloCzasu
      ? '#ff4444'
      : bonusAktywny
        ? '#ffcc00'
        : 'rgba(0, 255, 204, 0.6)'
    stoperCtx.stroke()

    stoperCtx.font = 'bold 46px monospace'
    stoperCtx.fillStyle = karaAktywna || maloCzasu
      ? '#ff5555'
      : bonusAktywny
        ? '#ffdd44'
        : '#00ffcc'
    stoperCtx.textAlign = 'center'
    stoperCtx.textBaseline = 'middle'
    stoperCtx.fillText(tekstCzasu, stoperCanvas.width / 2, stoperCanvas.height / 2 + 2)

    stoperTekstura.needsUpdate = true
  }

  /**
   * Rysuje centralny panel HUD: licznik błędów ('X') podczas rozgrywki
   * lub kartę podsumowania wyniku po wygranej / przegranej.
   */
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

    const etykietaPoziomu =
      stan.poziomTrudnosci === POZIOM_TRUDNOSCI.LATWY ? 'POZIOM ŁATWY' : 'POZIOM TRUDNY'

    if (stan.stanGry === STAN_GRY.WYGRANA) {
      hudCtx.font = 'bold 42px sans-serif'
      hudCtx.fillStyle = '#44ff88'
      hudCtx.fillText(
        stan.czyNowyRekord ? 'ZWYCIĘSTWO! - NOWY REKORD' : `ZWYCIĘSTWO! (${etykietaPoziomu})`,
        hudCanvas.width / 2,
        28
      )

      hudCtx.font = 'bold 27px sans-serif'
      hudCtx.fillStyle = '#ffffff'
      hudCtx.fillText(
        `Czas: ${formatujCzas(stan.czasRozgrywki)}   |   Błędy: ${stan.liczbaBledow}   |   Upuszczenia: ${stan.liczbaUpuszczen}`,
        hudCanvas.width / 2,
        102
      )

      hudCtx.font = '24px sans-serif'
      hudCtx.fillStyle = '#00ffcc'
      hudCtx.fillText(sformatujTekstRekordu(stan.poziomTrudnosci), hudCanvas.width / 2, 162)

      hudCtx.font = '24px sans-serif'
      hudCtx.fillStyle = '#cccccc'
      hudCtx.fillText('Klawisz R lub oba spusty = powrót do menu', hudCanvas.width / 2, 240)
    } else {
      hudCtx.font = 'bold 64px sans-serif'
      hudCtx.fillStyle = '#ff3333'
      hudCtx.fillText(
        stan.powodPrzegranej === 'czas' ? 'CZAS MINĄŁ!' : 'X  X  X',
        hudCanvas.width / 2,
        28
      )

      hudCtx.font = 'bold 36px sans-serif'
      hudCtx.fillStyle = '#ffffff'
      hudCtx.fillText(`KONIEC GRY! (${etykietaPoziomu})`, hudCanvas.width / 2, 114)

      hudCtx.font = '24px sans-serif'
      hudCtx.fillStyle = '#b8c4d8'
      hudCtx.fillText(
        `Czas: ${formatujCzas(stan.czasRozgrywki)}  |  Upuszczenia: ${stan.liczbaUpuszczen}`,
        hudCanvas.width / 2,
        174
      )

      hudCtx.font = '24px sans-serif'
      hudCtx.fillStyle = '#cccccc'
      hudCtx.fillText('Klawisz R lub oba spusty = powrót do menu', hudCanvas.width / 2, 240)
    }

    hudTekstura.needsUpdate = true
  }

  aktualizujHUD()

  return {
    menuGrupa,
    przyciskiMenu: aktywnePrzyciskiMenu,
    stoperSiatka,
    pokazMenuGlowne: () => przelaczEkranMenu(EKRAN_MENU.GLOWNE),
    odswiezTloMenu,
    aktualizujHUD,
    aktualizujStoperHUD,
    aktualizujRadarKul
  }
}