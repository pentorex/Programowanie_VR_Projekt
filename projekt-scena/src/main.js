import * as CANNON from 'https://cdn.jsdelivr.net/npm/cannon-es@0.20.0/dist/cannon-es.js'
import {
  STAN_GRY,
  POZIOM_TRUDNOSCI,
  KONFIGURACJA_POZIOMOW,
  STAN_DRONA,
  MAX_BLEDOW,
  CZAS_POWROTU_ZE_ZLEGO_POJEMNIKA,
  CZAS_POWROTU_Z_PODLOGI,
  KARA_CZASOWA_ZA_BLAD
} from './config.js'
import { stan, zapiszJesliRekord } from './state.js'
import { utworzSwiatFizyczny } from './physics.js'
import { utworzScene } from './scene.js'
import {
  utworzObiektyGry,
  wylosujUkladKul,
  aktualizujOrbitujaceKule,
  przywrocKuleNaStol,
  zresetujEmisjePojemnikow
} from './entities.js'
import { utworzDrona } from './drone.js'
import { utworzUI } from './ui.js'
import { utworzKontrolery, zawibruj } from './controllers.js'
import { utworzSystemEfektow } from './effects.js'

// Inicjalizacja podsystemów: fizyki, sceny 3D, obiektów rozgrywki, drona oraz efektów cząsteczkowych
const { swiatFizyczny, matFizycznyDomyslny, matFizycznyKula } = utworzSwiatFizyczny()
const { scena, kamera, renderer, wylosujMotywSceny, aktualizujAnimacjeMotywu } = utworzScene(
  swiatFizyczny,
  matFizycznyDomyslny
)
const { obiektyPojemnikow, obiektyKul } = utworzObiektyGry(
  scena,
  swiatFizyczny,
  matFizycznyDomyslny,
  matFizycznyKula
)
const dronSystem = utworzDrona(scena, obiektyPojemnikow)
const systemEfektow = utworzSystemEfektow(scena, obiektyKul)

let kontroler0 = null
let kontroler1 = null

/**
 * Resetuje statystyki rozgrywki, losuje nowy motyw otoczenia oraz układ kul
 * i przełącza aplikację w stan aktywnej gry dla wybranego poziomu trudności.
 */
function rozpocznijGreNaPoziomie(poziom) {
  const konfig = KONFIGURACJA_POZIOMOW[poziom]

  stan.poziomTrudnosci = poziom
  stan.liczbaBledow = 0
  stan.liczbaUpuszczen = 0
  stan.czasRozgrywki = 0
  stan.pozostalyCzas = konfig.limitCzasu
  stan.czasBonusuStopera = 0
  stan.czasKaryStopera = 0
  stan.czyNowyRekord = false
  stan.powodPrzegranej = 'bledy'
  stan.stanGry = STAN_GRY.GRA

  wylosujMotywSceny()
  systemEfektow.zresetujSmugi()

  ui.menuGrupa.visible = false
  zresetujEmisjePojemnikow(obiektyPojemnikow)
  dronSystem.zresetuj()
  wylosujUkladKul(obiektyKul, konfig.liczbaKul, kontroler0, kontroler1, poziom)
  ui.aktualizujHUD()
  ui.aktualizujStoperHUD()
}

/**
 * Przerywa bieżącą rozgrywkę lub zamyka ekran podsumowania i przywraca menu główne.
 */
function wrocDoMenu() {
  if (kontroler0?.userData.trzymany) kontroler0.userData.trzymany = null
  if (kontroler1?.userData.trzymany) kontroler1.userData.trzymany = null

  stan.stanGry = STAN_GRY.MENU
  stan.czasBonusuStopera = 0
  stan.czasKaryStopera = 0
  stan.pozostalyCzas = null
  systemEfektow.zresetujSmugi()
  zresetujEmisjePojemnikow(obiektyPojemnikow)
  dronSystem.zresetuj()
  obiektyKul.forEach((kula) => {
    kula.userData.trybOrbitalny = false
    kula.userData.naOrbicie = false
    przywrocKuleNaStol(kula, kontroler0, kontroler1)
  })
  ui.pokazMenuGlowne()
  ui.menuGrupa.visible = true
  ui.aktualizujHUD()
  ui.aktualizujStoperHUD()
}

/**
 * Kończy aktywną sesję immersyjną WebXR (jeśli jest uruchomiona) i wraca do menu.
 */
function wyjdzZGry() {
  const sesjaVR = renderer.xr.getSession()
  if (sesjaVR) {
    sesjaVR.end()
  }
  wrocDoMenu()
}

const ui = utworzUI(scena, kamera, {
  naWyborPoziomu: rozpocznijGreNaPoziomie,
  naWyjscie: wyjdzZGry
})

const systemKontrolerow = utworzKontrolery(scena, renderer, kamera, {
  obiektyKul,
  obiektyPojemnikow,
  przyciskiMenu: ui.przyciskiMenu,
  wrocDoMenu
})
kontroler0 = systemKontrolerow.kontroler0
kontroler1 = systemKontrolerow.kontroler1

/**
 * Wyzwala dwukrotny rozbłysk materiału pojemnika oraz wibracje kontrolerów po poprawnym trafieniu.
 */
function sygnalizujPoprawneOdlozenie(pojemnik, czyZBonusem = false) {
  const mat = pojemnik.userData.material
  const czasyMigniec = [0, 160]
  const kolorRozblysku = czyZBonusem ? 0xffdd44 : 0x88ff88

  czasyMigniec.forEach((opoznienie) => {
    setTimeout(() => {
      if (stan.stanGry !== STAN_GRY.GRA) return
      mat.emissive.setHex(kolorRozblysku)
      zawibruj(kontroler0, czyZBonusem ? 0.9 : 0.7, 75)
      zawibruj(kontroler1, czyZBonusem ? 0.9 : 0.7, 75)

      setTimeout(() => {
        if (stan.stanGry === STAN_GRY.GRA) {
          mat.emissive.setHex(0x000000)
        }
      }, 90)
    }, opoznienie)
  })
}

/**
 * Sprawdza, czy wszystkie aktywne w danej rundzie kule zostały poprawnie posortowane.
 */
function sprawdzWarunekZwyciestwa() {
  const aktywneKule = obiektyKul.filter((kula) => kula.userData.aktywna)
  const wszystkieZaliczone = aktywneKule.every((kula) => kula.userData.zaliczona)

  if (wszystkieZaliczone && stan.stanGry === STAN_GRY.GRA) {
    stan.stanGry = STAN_GRY.WYGRANA
    stan.czyNowyRekord = zapiszJesliRekord()
    zawibruj(kontroler0, 0.9, 250)
    zawibruj(kontroler1, 0.9, 250)
    ui.aktualizujHUD()
  }
}

/**
 * Weryfikuje położenie każdej aktywnej kuli względem wnętrza pojemników oraz podłogi:
 * - utrzymuje zaliczone kule wewnątrz docelowego pojemnika przy zachowaniu fizyki DYNAMIC,
 * - nalicza błędy i kary czasowe za kule pozostawione w niewłaściwym pojemniku,
 * - przyznaje premie czasowe za trafienie w pojemnik skanowany przez drona,
 * - zlicza upuszczenia na podłogę i przywraca kule po upływie zadanego czasu.
 */
function sprawdzWalidacjeKul(dt) {
  if (stan.stanGry !== STAN_GRY.GRA) return

  obiektyKul.forEach((kula) => {
    if (!kula.userData.aktywna || kula.userData.naOrbicie) return

    if (kontroler0.userData.trzymany === kula || kontroler1.userData.trzymany === kula) {
      kula.userData.czasNaPodlodze = 0
      kula.userData.czasWZlymPojemniku = 0
      return
    }

    const pos = kula.position
    const r = kula.userData.promien
    const cialo = kula.userData.cialo

    // Zaliczone kule zachowują dynamikę wewnątrz pojemnika, lecz mają ograniczoną wysokość wyskoku
    if (kula.userData.zaliczona) {
      const docelowy = kula.userData.docelowyPojemnik
      if (docelowy) {
        const w = docelowy.userData.wymiary
        const maxY = docelowy.position.y + w.wys - r * 0.5
        if (cialo.position.y > maxY) {
          cialo.position.y = maxY
          if (cialo.velocity.y > 0) cialo.velocity.y = 0
        }
      }
      return
    }

    // Sprawdzenie obecności kuli wewnątrz przestrzeni roboczej któregokolwiek pojemnika
    for (const pojemnik of obiektyPojemnikow) {
      const w = pojemnik.userData.wymiary
      const polSzerWew = w.szer / 2 - w.grubosc
      const polGlebWew = w.gleb / 2 - w.grubosc
      const dnoY = pojemnik.position.y + w.grubosc
      const goraY = pojemnik.position.y + w.wys - r * 0.3

      const wewnatrzX = Math.abs(pos.x - pojemnik.position.x) <= polSzerWew
      const wewnatrzZ = Math.abs(pos.z - pojemnik.position.z) <= polGlebWew
      const wewnatrzY = pos.y >= dnoY && pos.y <= goraY

      if (wewnatrzX && wewnatrzZ && wewnatrzY) {
        const pasujeKolor = kula.userData.kolor === pojemnik.userData.kolor
        const pasujeRozmiar = kula.userData.rozmiar === pojemnik.userData.rozmiar

        if (!pasujeKolor || !pasujeRozmiar) {
          if (kula.userData.czasWZlymPojemniku === 0) {
            zawibruj(kontroler0, 0.5, 80)
            zawibruj(kontroler1, 0.5, 80)
          }

          kula.userData.czasWZlymPojemniku += dt
          const impuls = Math.floor(kula.userData.czasWZlymPojemniku / 0.2) % 2 === 0
          kula.material.emissive.setHex(impuls ? 0xaa3300 : 0x220000)

          if (kula.userData.czasWZlymPojemniku >= CZAS_POWROTU_ZE_ZLEGO_POJEMNIKA) {
            systemEfektow.wyzwolRozblyskCzasteczek(kula.position, 0xff3333, 24)
            przywrocKuleNaStol(kula, kontroler0, kontroler1)

            stan.liczbaBledow = Math.min(MAX_BLEDOW, stan.liczbaBledow + 1)
            stan.czasRozgrywki += KARA_CZASOWA_ZA_BLAD
            stan.czasBonusuStopera = 0
            stan.czasKaryStopera = 1.1

            if (stan.pozostalyCzas !== null) {
              stan.pozostalyCzas = Math.max(0, stan.pozostalyCzas - KARA_CZASOWA_ZA_BLAD)
            }

            zawibruj(kontroler0, 0.85, 180)
            zawibruj(kontroler1, 0.85, 180)

            if (stan.liczbaBledow >= MAX_BLEDOW) {
              stan.powodPrzegranej = 'bledy'
              stan.stanGry = STAN_GRY.PRZEGRANA
            } else if (stan.pozostalyCzas !== null && stan.pozostalyCzas <= 0) {
              stan.powodPrzegranej = 'czas'
              stan.stanGry = STAN_GRY.PRZEGRANA
            }

            ui.aktualizujStoperHUD()
            ui.aktualizujHUD()
          }
        } else {
          kula.userData.zaliczona = true
          kula.userData.docelowyPojemnik = pojemnik
          kula.userData.czasWZlymPojemniku = 0
          kula.material.emissive.setHex(0x114411)

          cialo.linearDamping = 0.75
          cialo.angularDamping = 0.75

          if (kontroler0.userData.wskazywany === kula) kontroler0.userData.wskazywany = null
          if (kontroler1.userData.wskazywany === kula) kontroler1.userData.wskazywany = null

          const czySkanowanyPrzezDrona =
            dronSystem.dron.stan === STAN_DRONA.SKANOWANIE &&
            dronSystem.dron.skanowanyPojemnik === pojemnik

          if (czySkanowanyPrzezDrona) {
            stan.czasRozgrywki = Math.max(0, stan.czasRozgrywki - 2.0)
            if (stan.pozostalyCzas !== null) {
              stan.pozostalyCzas += 2.0
            }
            stan.czasKaryStopera = 0
            stan.czasBonusuStopera = 1.1
            ui.aktualizujStoperHUD()
            dronSystem.przejdzDoStanu(STAN_DRONA.ZMIANA_CELU)
          }

          systemEfektow.wyzwolRozblyskCzasteczek(
            kula.position,
            czySkanowanyPrzezDrona ? 0xffdd44 : 0x66ff88,
            czySkanowanyPrzezDrona ? 42 : 24
          )

          sygnalizujPoprawneOdlozenie(pojemnik, czySkanowanyPrzezDrona)
          sprawdzWarunekZwyciestwa()
        }
        return
      }
    }

    if (kula.userData.czasWZlymPojemniku > 0) {
      kula.userData.czasWZlymPojemniku = 0
      kula.material.emissive.setHex(0x000000)
    }

    // Detekcja kontaktu z podłogą i odliczanie czasu do automatycznego powrotu kuli
    if (pos.y <= r + 0.02) {
      if (!kula.userData.upuszczenieZliczone) {
        kula.userData.upuszczenieZliczone = true
        stan.liczbaUpuszczen += 1
      }

      kula.userData.czasNaPodlodze += dt
      if (kula.userData.czasNaPodlodze >= CZAS_POWROTU_Z_PODLOGI) {
        przywrocKuleNaStol(kula, kontroler0, kontroler1)
      }
    } else {
      kula.userData.czasNaPodlodze = 0
    }
  })
}

// Skróty klawiszowe do debugowania i obsługi gry w trybie desktopowym
window.addEventListener('keydown', (e) => {
  const klawisz = e.key.toLowerCase()
  if (klawisz === 'm') {
    console.log('--- STATYSTYKI RENDEROWANIA ---')
    console.log('Wywołania rysowania:', renderer.info.render.calls)
    console.log('Trójkąty:', renderer.info.render.triangles)
    console.log('Programy cieniujące:', renderer.info.programs.length)
  } else if (
    klawisz === 'r' &&
    (stan.stanGry === STAN_GRY.WYGRANA || stan.stanGry === STAN_GRY.PRZEGRANA)
  ) {
    wrocDoMenu()
  } else if (klawisz === '1' && stan.stanGry === STAN_GRY.MENU) {
    rozpocznijGreNaPoziomie(POZIOM_TRUDNOSCI.LATWY)
  } else if (klawisz === '2' && stan.stanGry === STAN_GRY.MENU) {
    rozpocznijGreNaPoziomie(POZIOM_TRUDNOSCI.TRUDNY)
  }
})

let poprzedniCzas = 0

/**
 * Główna pętla klatki WebXR / Three.js:
 * 1. Oblicza krok czasowy `dt` i prędkości kontrolerów.
 * 2. Aktualizuje zegar rozgrywki, liczniki premii/kar oraz sprawdza limit czasu.
 * 3. Przelicza animacje tła, ruch drona oraz orbity kul.
 * 4. Wykonuje krok symulacji fizycznej `cannon-es` i synchronizuje transformacje siatek 3D.
 * 5. Waliduje stan kul, aktualizuje efekty cząsteczkowe, laser i radar HUD, po czym renderuje klatkę.
 */
renderer.setAnimationLoop((czas) => {
  const dt = poprzedniCzas > 0 ? Math.min((czas - poprzedniCzas) / 1000, 0.05) : 1 / 72
  poprzedniCzas = czas
  const czasSek = czas / 1000

  systemKontrolerow.aktualizujPredkosci(dt)

  if (stan.stanGry === STAN_GRY.GRA) {
    stan.czasRozgrywki += dt
    if (stan.czasBonusuStopera > 0) {
      stan.czasBonusuStopera = Math.max(0, stan.czasBonusuStopera - dt)
    }
    if (stan.czasKaryStopera > 0) {
      stan.czasKaryStopera = Math.max(0, stan.czasKaryStopera - dt)
    }

    if (stan.pozostalyCzas !== null) {
      stan.pozostalyCzas = Math.max(0, stan.pozostalyCzas - dt)
      if (stan.pozostalyCzas <= 0) {
        stan.powodPrzegranej = 'czas'
        stan.stanGry = STAN_GRY.PRZEGRANA
        zawibruj(kontroler0, 0.9, 300)
        zawibruj(kontroler1, 0.9, 300)
        ui.aktualizujHUD()
      }
    }

    ui.aktualizujStoperHUD()
  } else if (ui.stoperSiatka.visible) {
    ui.aktualizujStoperHUD()
  }

  aktualizujAnimacjeMotywu(czasSek)
  dronSystem.aktualizuj(dt, czasSek)

  if (stan.stanGry === STAN_GRY.GRA) {
    aktualizujOrbitujaceKule(obiektyKul, dt, czasSek, kontroler0, kontroler1)
  }

  if (stan.stanGry === STAN_GRY.WYGRANA) {
    const fazaMigniecia = Math.floor(czasSek / 0.5) % 2 === 0
    const kolorEmisji = fazaMigniecia ? 0x66ff88 : 0x000000
    obiektyPojemnikow.forEach((p) => {
      p.userData.material.emissive.setHex(kolorEmisji)
    })
  }

  systemKontrolerow.aktualizujTrzymaneObiekty()

  swiatFizyczny.step(1 / 72, dt, 3)

  obiektyKul.forEach((kula) => {
    if (!kula.userData.aktywna || kula.userData.naOrbicie) return
    if (kontroler0.userData.trzymany !== kula && kontroler1.userData.trzymany !== kula) {
      const cialo = kula.userData.cialo
      kula.position.set(cialo.position.x, cialo.position.y, cialo.position.z)
      kula.quaternion.set(
        cialo.quaternion.x,
        cialo.quaternion.y,
        cialo.quaternion.z,
        cialo.quaternion.w
      )
    }
  })

  sprawdzWalidacjeKul(dt)
  systemEfektow.aktualizuj(dt, stan.stanGry === STAN_GRY.GRA)
  systemKontrolerow.aktualizujWskazywanie()
  ui.aktualizujRadarKul(obiektyKul, kontroler0, kontroler1)

  renderer.render(scena, kamera)
})