import * as THREE from 'three'
import * as CANNON from 'https://cdn.jsdelivr.net/npm/cannon-es@0.20.0/dist/cannon-es.js'
import {
  DEFINICJE_POJEMNIKOW,
  PULA_DEFINICJI_KUL,
  SLOTY_STARTOWE_KUL,
  POZIOM_TRUDNOSCI
} from './config.js'

/**
 * Zwraca nową tablicę z elementami ułożonymi w losowej kolejności (algorytm Fishera-Yatesa).
 * @template T
 * @param {T[]} tablica - Tablica źródłowa (nie jest modyfikowana w miejscu).
 * @returns {T[]} Nowa, przetasowana kopia tablicy.
 */
function potasujTablice(tablica) {
  const kopia = [...tablica]
  for (let i = kopia.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[kopia[i], kopia[j]] = [kopia[j], kopia[i]]
  }
  return kopia
}

/**
 * Tworzy otwarty od góry pojemnik złożony z 5 osobnych ścianek (dno + 4 boki)
 * zarówno w warstwie wizualnej (THREE.Group), jak i w silniku fizyki (złożony CANNON.Body).
 */
function utworzPojemnik(scena, swiatFizyczny, matFizycznyDomyslny, szer, wys, gleb, materialBazowy, pozycja, grubosc = 0.01) {
  const grupa = new THREE.Group()
  grupa.position.copy(pozycja)
  const wysScianki = wys - grubosc
  const material = materialBazowy.clone()

  const cialoPojemnika = new CANNON.Body({
    mass: 0,
    material: matFizycznyDomyslny,
    position: new CANNON.Vec3(pozycja.x, pozycja.y, pozycja.z)
  })

  // Dno pojemnika
  const dno = new THREE.Mesh(new THREE.BoxGeometry(szer, grubosc, gleb), material)
  dno.position.set(0, grubosc / 2, 0)
  grupa.add(dno)
  cialoPojemnika.addShape(
    new CANNON.Box(new CANNON.Vec3(szer / 2, grubosc / 2, gleb / 2)),
    new CANNON.Vec3(0, grubosc / 2, 0)
  )

  // Ścianka przednia oraz tylna
  const geomPrzodTyl = new THREE.BoxGeometry(szer, wysScianki, grubosc)
  const shapePrzodTyl = new CANNON.Box(new CANNON.Vec3(szer / 2, wysScianki / 2, grubosc / 2))

  const scianaPrzednia = new THREE.Mesh(geomPrzodTyl, material)
  scianaPrzednia.position.set(0, grubosc + wysScianki / 2, gleb / 2 - grubosc / 2)
  grupa.add(scianaPrzednia)
  cialoPojemnika.addShape(
    shapePrzodTyl,
    new CANNON.Vec3(0, grubosc + wysScianki / 2, gleb / 2 - grubosc / 2)
  )

  const scianaTylna = new THREE.Mesh(geomPrzodTyl, material)
  scianaTylna.position.set(0, grubosc + wysScianki / 2, -gleb / 2 + grubosc / 2)
  grupa.add(scianaTylna)
  cialoPojemnika.addShape(
    shapePrzodTyl,
    new CANNON.Vec3(0, grubosc + wysScianki / 2, -gleb / 2 + grubosc / 2)
  )

  // Ścianka lewa oraz prawa (zwężone o grubość ścianek przedniej i tylnej)
  const geomLewaPrawa = new THREE.BoxGeometry(grubosc, wysScianki, gleb - 2 * grubosc)
  const shapeLewaPrawa = new CANNON.Box(
    new CANNON.Vec3(grubosc / 2, wysScianki / 2, (gleb - 2 * grubosc) / 2)
  )

  const scianaLewa = new THREE.Mesh(geomLewaPrawa, material)
  scianaLewa.position.set(-szer / 2 + grubosc / 2, grubosc + wysScianki / 2, 0)
  grupa.add(scianaLewa)
  cialoPojemnika.addShape(
    shapeLewaPrawa,
    new CANNON.Vec3(-szer / 2 + grubosc / 2, grubosc + wysScianki / 2, 0)
  )

  const scianaPrawa = new THREE.Mesh(geomLewaPrawa, material)
  scianaPrawa.position.set(szer / 2 - grubosc / 2, grubosc + wysScianki / 2, 0)
  grupa.add(scianaPrawa)
  cialoPojemnika.addShape(
    shapeLewaPrawa,
    new CANNON.Vec3(szer / 2 - grubosc / 2, grubosc + wysScianki / 2, 0)
  )

  grupa.children.forEach((scianka) => {
    scianka.castShadow = true
    scianka.receiveShadow = true
  })

  grupa.userData.wymiary = { szer, wys, gleb, grubosc }
  grupa.userData.material = material
  scena.add(grupa)
  swiatFizyczny.addBody(cialoPojemnika)

  return grupa
}

/**
 * Inicjalizuje wszystkie 4 pojemniki docelowe oraz pełną pulę 8 kul wraz z ich ciałami fizycznymi.
 */
export function utworzObiektyGry(scena, swiatFizyczny, matFizycznyDomyslny, matFizycznyKula) {
  const obiektyPojemnikow = DEFINICJE_POJEMNIKOW.map((p) => {
    const mat = new THREE.MeshStandardMaterial({ color: p.kolorHex, roughness: 0.4 })
    const pojemnik = utworzPojemnik(
      scena,
      swiatFizyczny,
      matFizycznyDomyslny,
      p.wymiar[0],
      p.wymiar[1],
      p.wymiar[2],
      mat,
      new THREE.Vector3(p.x, 0.8, -0.68)
    )
    pojemnik.userData.kolor = p.kolorNazwa
    pojemnik.userData.rozmiar = p.rozmiarNazwa
    return pojemnik
  })

  const obiektyKul = PULA_DEFINICJI_KUL.map((k, indeks) => {
    const promien = k.srednica / 2
    const kula = new THREE.Mesh(
      new THREE.SphereGeometry(promien, 24, 24),
      new THREE.MeshStandardMaterial({ color: k.kolor, roughness: 0.2 })
    )

    const slot = SLOTY_STARTOWE_KUL[indeks]
    const pozycjaStartowa = new THREE.Vector3(slot.x, 0.8 + promien + 0.02, slot.z)
    kula.position.copy(pozycjaStartowa)
    kula.castShadow = true
    kula.receiveShadow = true
    scena.add(kula)

    const cialoKuli = new CANNON.Body({
      mass: k.masa,
      material: matFizycznyKula,
      shape: new CANNON.Sphere(promien),
      position: new CANNON.Vec3(pozycjaStartowa.x, pozycjaStartowa.y, pozycjaStartowa.z),
      linearDamping: 0.2,
      angularDamping: 0.3
    })
    swiatFizyczny.addBody(cialoKuli)

    kula.userData.cialo = cialoKuli
    kula.userData.pozycjaStartowa = pozycjaStartowa.clone()
    kula.userData.kolor = k.kolorNazwa
    kula.userData.rozmiar = k.rozmiarNazwa
    kula.userData.promien = promien
    kula.userData.aktywna = true
    kula.userData.trybOrbitalny = false
    kula.userData.naOrbicie = false
    kula.userData.orbita = null
    kula.userData.czasNaPodlodze = 0
    kula.userData.czasWZlymPojemniku = 0
    kula.userData.zaliczona = false
    kula.userData.upuszczenieZliczone = false
    kula.userData.docelowyPojemnik = null
    return kula
  })

  return { obiektyPojemnikow, obiektyKul }
}

/**
 * Konfiguruje zestaw kul dla nowej rundy na podstawie poziomu trudności:
 * - wybiera losowy podzbiór `liczbaAktywnychKul` obiektów z puli (nieużywane zamraża poza sceną),
 * - na poziomie łatwym rozkłada je w losowych slotach na stole,
 * - na poziomie trudnym inicjalizuje parametry ruchu orbitalnego wokół gracza.
 */
export function wylosujUkladKul(obiektyKul, liczbaAktywnychKul, kontroler0, kontroler1, poziom) {
  const indeksyKul = potasujTablice(obiektyKul.map((_, i) => i))
  const wybraneIndeksy = new Set(indeksyKul.slice(0, liczbaAktywnychKul))
  const wylosowaneSloty = potasujTablice(SLOTY_STARTOWE_KUL)
  const czyOrbita = poziom === POZIOM_TRUDNOSCI.TRUDNY

  let licznikSlotu = 0

  obiektyKul.forEach((kula, idx) => {
    const czyAktywna = wybraneIndeksy.has(idx)
    kula.userData.aktywna = czyAktywna
    kula.visible = czyAktywna

    if (czyAktywna) {
      const slotIdx = licznikSlotu++
      const slot = wylosowaneSloty[slotIdx]
      const r = kula.userData.promien

      kula.userData.trybOrbitalny = czyOrbita

      if (czyOrbita) {
        const kierunek = slotIdx % 2 === 0 ? 1 : -1
        kula.userData.orbita = {
          kat: (slotIdx / liczbaAktywnychKul) * Math.PI * 2 + (Math.random() - 0.5) * 0.35,
          promien: 0.46 + (slotIdx % 3) * 0.08 + Math.random() * 0.03,
          wysokoscBazowa: 1.08 + (slotIdx % 4) * 0.10,
          amplitudaWysokosci: 0.08 + Math.random() * 0.07,
          czestotliwoscWysokosci: 1.1 + Math.random() * 1.1,
          predkoscKatowaBazowa: kierunek * (0.55 + Math.random() * 0.65),
          czestotliwoscPredkosci: 0.7 + Math.random() * 0.9,
          faza: Math.random() * Math.PI * 2
        }
      } else {
        kula.userData.orbita = null
        const losoweDx = (Math.random() - 0.5) * 0.03
        const losoweDz = (Math.random() - 0.5) * 0.02
        kula.userData.pozycjaStartowa.set(slot.x + losoweDx, 0.8 + r + 0.02, slot.z + losoweDz)
      }

      przywrocKuleNaStol(kula, kontroler0, kontroler1)
    } else {
      kula.userData.trybOrbitalny = false
      kula.userData.naOrbicie = false
      kula.userData.orbita = null

      const cialo = kula.userData.cialo
      cialo.velocity.set(0, 0, 0)
      cialo.angularVelocity.set(0, 0, 0)
      cialo.type = CANNON.Body.STATIC
      cialo.position.set(0, -10 - idx, 0)
      cialo.updateMassProperties()

      kula.position.set(0, -10 - idx, 0)
      kula.userData.zaliczona = true
    }
  })
}

/**
 * Aktualizuje położenie kul pozostających na orbicie wokół gracza (poziom trudny)
 * z harmoniczną modulacją prędkości kątowej i wysokości w zasięgu ramion.
 */
export function aktualizujOrbitujaceKule(obiektyKul, dt, czasSek, kontroler0, kontroler1) {
  obiektyKul.forEach((kula) => {
    if (!kula.userData.aktywna || !kula.userData.naOrbicie || kula.userData.zaliczona) return
    if (kontroler0?.userData.trzymany === kula || kontroler1?.userData.trzymany === kula) return

    const o = kula.userData.orbita
    if (!o) return

    const mnoznikPredkosci = 1.0 + 0.55 * Math.sin(czasSek * o.czestotliwoscPredkosci + o.faza)
    o.kat += o.predkoscKatowaBazowa * mnoznikPredkosci * dt

    const x = Math.cos(o.kat) * o.promien
    const z = Math.sin(o.kat) * o.promien
    const surowaY =
      o.wysokoscBazowa + Math.sin(czasSek * o.czestotliwoscWysokosci + o.faza) * o.amplitudaWysokosci
    const y = Math.max(0.98, Math.min(1.48, surowaY))

    kula.position.set(x, y, z)
    kula.rotation.y += dt * 1.4
    kula.rotation.x += dt * 0.7

    const cialo = kula.userData.cialo
    cialo.position.set(x, y, z)
    cialo.quaternion.set(kula.quaternion.x, kula.quaternion.y, kula.quaternion.z, kula.quaternion.w)
    cialo.velocity.set(0, 0, 0)
    cialo.angularVelocity.set(0, 0, 0)
  })
}

/**
 * Resetuje stan fizyczny i liczniki kuli oraz przywraca ją na jej pozycję początkową:
 * na orbitę (w trybie trudnym) lub na przypisany slot na stole (w trybie łatwym).
 */
export function przywrocKuleNaStol(kula, kontroler0, kontroler1) {
  if (!kula.userData.aktywna) return

  const cialo = kula.userData.cialo
  kula.userData.czasNaPodlodze = 0
  kula.userData.czasWZlymPojemniku = 0
  kula.userData.zaliczona = false
  kula.userData.upuszczenieZliczone = false
  kula.userData.docelowyPojemnik = null

  if (kula.userData.trybOrbitalny && kula.userData.orbita) {
    kula.userData.naOrbicie = true
    cialo.type = CANNON.Body.KINEMATIC
    cialo.updateMassProperties()
    cialo.velocity.set(0, 0, 0)
    cialo.angularVelocity.set(0, 0, 0)
    cialo.linearDamping = 0.2
    cialo.angularDamping = 0.3

    const o = kula.userData.orbita
    const x = Math.cos(o.kat) * o.promien
    const z = Math.sin(o.kat) * o.promien
    const y = Math.max(0.98, Math.min(1.48, o.wysokoscBazowa))
    kula.position.set(x, y, z)
    cialo.position.set(x, y, z)
  } else {
    kula.userData.naOrbicie = false
    const start = kula.userData.pozycjaStartowa

    cialo.type = CANNON.Body.DYNAMIC
    cialo.updateMassProperties()
    cialo.velocity.set(0, 0, 0)
    cialo.angularVelocity.set(0, 0, 0)
    cialo.position.set(start.x, start.y, start.z)
    cialo.quaternion.set(0, 0, 0, 1)
    cialo.wakeUp()
    cialo.linearDamping = 0.2
    cialo.angularDamping = 0.3

    kula.position.copy(start)
    kula.quaternion.set(0, 0, 0, 1)
  }

  const czyWskazywana =
    kontroler0?.userData.wskazywany === kula || kontroler1?.userData.wskazywany === kula
  kula.material.emissive.setHex(czyWskazywana ? 0x333333 : 0x000000)
}

/**
 * Wyłącza podświetlenie (emisję) materiałów wszystkich pojemników.
 */
export function zresetujEmisjePojemnikow(obiektyPojemnikow) {
  obiektyPojemnikow.forEach((p) => {
    p.userData.material.emissive.setHex(0x000000)
  })
}