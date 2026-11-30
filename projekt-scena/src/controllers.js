import * as THREE from 'three'
import * as CANNON from 'https://cdn.jsdelivr.net/npm/cannon-es@0.20.0/dist/cannon-es.js'
import { XRControllerModelFactory } from 'three/addons/webxr/XRControllerModelFactory.js'
import { STAN_GRY } from './config.js'
import { stan } from './state.js'
import { ograniczPozycjeTrzymanejKuli } from './physics.js'

const KOLOR_DOMYSLNY_LINII = 0x00ffff
const KOLOR_AKTYWNY_LINII = 0xffaa00
const DOMYSLNA_DLUGOSC_LINII = 1.0

export function zawibruj(kontroler, moc = 0.4, czasMs = 40) {
  const aktuator = kontroler?.userData.zrodlo?.gamepad?.hapticActuators?.[0]
  if (aktuator) {
    aktuator.pulse(moc, czasMs)
  }
}

export function utworzKontrolery(scena, renderer, kamera, { obiektyKul, obiektyPojemnikow, przyciskiMenu, wrocDoMenu }) {
  const fabrykaModeli = new XRControllerModelFactory()
  const geometriaLinii = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, 0, -1)
  ])

  const kontrolery = []

  function skonfiguruj(indeks) {
    const kontroler = renderer.xr.getController(indeks)
    scena.add(kontroler)

    const chwyt = renderer.xr.getControllerGrip(indeks)
    chwyt.add(fabrykaModeli.createControllerModel(chwyt))
    scena.add(chwyt)

    const materialLinii = new THREE.LineBasicMaterial({ color: KOLOR_DOMYSLNY_LINII })
    const linia = new THREE.Line(geometriaLinii, materialLinii)
    linia.scale.z = DOMYSLNA_DLUGOSC_LINII
    kontroler.add(linia)

    kontroler.userData.linia = linia
    kontroler.userData.wskazywany = null
    kontroler.userData.wskazywanyPrzycisk = null
    kontroler.userData.trzymany = null
    kontroler.userData.spustWcisniety = false
    kontroler.userData.lokalnePrzesuniecieChwytu = new THREE.Vector3()
    kontroler.userData.poprzedniaPozycja = new THREE.Vector3()
    kontroler.userData.predkoscKontrolera = new THREE.Vector3()

    kontroler.addEventListener('selectstart', () => {
      kontroler.userData.spustWcisniety = true
      materialLinii.color.setHex(KOLOR_AKTYWNY_LINII)

      if (stan.stanGry === STAN_GRY.MENU && kontroler.userData.wskazywanyPrzycisk) {
        zawibruj(kontroler, 0.5, 45)
        kontroler.userData.wskazywanyPrzycisk.userData.akcja()
        return
      }

      if (
        (stan.stanGry === STAN_GRY.WYGRANA || stan.stanGry === STAN_GRY.PRZEGRANA) &&
        kontrolery[0]?.userData.spustWcisniety &&
        kontrolery[1]?.userData.spustWcisniety
      ) {
        wrocDoMenu()
      }
    })

    kontroler.addEventListener('selectend', () => {
      kontroler.userData.spustWcisniety = false
      materialLinii.color.setHex(KOLOR_DOMYSLNY_LINII)
    })

    kontroler.addEventListener('squeezestart', () => {
      if (stan.stanGry !== STAN_GRY.GRA || kontroler.userData.trzymany !== null) return

      const obiekt = kontroler.userData.wskazywany
      if (obiekt !== null && obiekt.userData.aktywna && !obiekt.userData.zaliczona) {
        const drugi = kontrolery[1 - indeks]
        if (drugi?.userData.trzymany === obiekt) {
          drugi.userData.trzymany = null
        }

        const cialo = obiekt.userData.cialo
        cialo.type = CANNON.Body.KINEMATIC
        cialo.velocity.set(0, 0, 0)
        cialo.angularVelocity.set(0, 0, 0)

        obiekt.userData.czasNaPodlodze = 0
        obiekt.userData.czasWZlymPojemniku = 0
        obiekt.userData.upuszczenieZliczone = false

        kontroler.updateMatrixWorld(true)
        kontroler.userData.lokalnePrzesuniecieChwytu
          .copy(obiekt.position)
          .applyMatrix4(kontroler.matrixWorld.clone().invert())

        kontroler.userData.trzymany = obiekt
        zawibruj(kontroler, 0.5, 50)
        obiekt.material.emissive.setHex(0x665500)
      }
    })

    kontroler.addEventListener('squeezeend', () => {
      const obiekt = kontroler.userData.trzymany
      if (obiekt !== null) {
        kontroler.userData.trzymany = null

        const cialo = obiekt.userData.cialo
        cialo.position.set(obiekt.position.x, obiekt.position.y, obiekt.position.z)
        cialo.type = CANNON.Body.DYNAMIC
        cialo.wakeUp()

        const v = kontroler.userData.predkoscKontrolera
        cialo.velocity.set(v.x, v.y, v.z)

        obiekt.material.emissive.setHex(
          kontroler.userData.wskazywany === obiekt ? 0x333333 : 0x000000
        )
        zawibruj(kontroler, 0.2, 25)
      }
    })

    kontroler.addEventListener('connected', (zdarzenie) => {
      kontroler.userData.zrodlo = zdarzenie.data
    })

    return kontroler
  }

  kontrolery.push(skonfiguruj(0), skonfiguruj(1))

  const promien = new THREE.Raycaster()
  const macierzObrotu = new THREE.Matrix4()
  const roboczyWektorSwiata = new THREE.Vector3()
  const roboczyKwaternionSwiata = new THREE.Quaternion()
  const myszNDC = new THREE.Vector2()

  window.addEventListener('pointerdown', (e) => {
    if (stan.stanGry !== STAN_GRY.MENU || renderer.xr.isPresenting) return
    myszNDC.x = (e.clientX / window.innerWidth) * 2 - 1
    myszNDC.y = -(e.clientY / window.innerHeight) * 2 + 1
    promien.setFromCamera(myszNDC, kamera)
    const trafienia = promien.intersectObjects(przyciskiMenu, false)
    if (trafienia.length > 0) {
      trafienia[0].object.userData.akcja()
    }
  })

  function aktualizujPredkosci(dt) {
    kontrolery.forEach((kontroler) => {
      kontroler.getWorldPosition(roboczyWektorSwiata)
      if (dt > 0) {
        kontroler.userData.predkoscKontrolera
          .subVectors(roboczyWektorSwiata, kontroler.userData.poprzedniaPozycja)
          .divideScalar(dt)
      }
      kontroler.userData.poprzedniaPozycja.copy(roboczyWektorSwiata)
    })
  }

  function aktualizujTrzymaneObiekty() {
    const aktywneKule = obiektyKul.filter((k) => k.userData.aktywna)

    kontrolery.forEach((kontroler) => {
      const trzymany = kontroler.userData.trzymany
      if (trzymany !== null) {
        kontroler.updateMatrixWorld(true)
        roboczyWektorSwiata
          .copy(kontroler.userData.lokalnePrzesuniecieChwytu)
          .applyMatrix4(kontroler.matrixWorld)

        ograniczPozycjeTrzymanejKuli(trzymany, roboczyWektorSwiata, obiektyPojemnikow, aktywneKule)

        trzymany.position.copy(roboczyWektorSwiata)
        kontroler.getWorldQuaternion(roboczyKwaternionSwiata)
        trzymany.quaternion.copy(roboczyKwaternionSwiata)

        const cialo = trzymany.userData.cialo
        cialo.position.set(roboczyWektorSwiata.x, roboczyWektorSwiata.y, roboczyWektorSwiata.z)
        cialo.quaternion.set(
          roboczyKwaternionSwiata.x,
          roboczyKwaternionSwiata.y,
          roboczyKwaternionSwiata.z,
          roboczyKwaternionSwiata.w
        )
      }
    })
  }

  function aktualizujWskazywanie() {
    kontrolery.forEach((kontroler, idx) => {
      const drugiKontroler = kontrolery[1 - idx]

      if (stan.stanGry === STAN_GRY.WYGRANA || stan.stanGry === STAN_GRY.PRZEGRANA) {
        kontroler.userData.linia.visible = false
        return
      }

      if (stan.stanGry === STAN_GRY.MENU) {
        kontroler.userData.linia.visible = true
        macierzObrotu.identity().extractRotation(kontroler.matrixWorld)
        promien.ray.origin.setFromMatrixPosition(kontroler.matrixWorld)
        promien.ray.direction.set(0, 0, -1).applyMatrix4(macierzObrotu)

        const trafieniaMenu = promien.intersectObjects(przyciskiMenu, false)
        kontroler.userData.wskazywanyPrzycisk =
          trafieniaMenu.length > 0 ? trafieniaMenu[0].object : null
        kontroler.userData.linia.scale.z =
          trafieniaMenu.length > 0 ? trafieniaMenu[0].distance : 1.5

        przyciskiMenu.forEach((btn) => {
          const najechany =
            kontrolery[0].userData.wskazywanyPrzycisk === btn ||
            kontrolery[1].userData.wskazywanyPrzycisk === btn
          if (btn.userData.najechany !== najechany) {
            btn.userData.najechany = najechany
            btn.userData.rysuj(najechany)
          }
        })
        return
      }

      if (kontroler.userData.trzymany !== null) {
        kontroler.userData.linia.visible = false
        return
      }
      kontroler.userData.linia.visible = true

      macierzObrotu.identity().extractRotation(kontroler.matrixWorld)
      promien.ray.origin.setFromMatrixPosition(kontroler.matrixWorld)
      promien.ray.direction.set(0, 0, -1).applyMatrix4(macierzObrotu)

      const dostepneKule = obiektyKul.filter((k) => k.userData.aktywna && !k.userData.zaliczona)
      const trafienia = promien.intersectObjects(dostepneKule, false)
      const nowyWskazywany = trafienia.length > 0 ? trafienia[0].object : null
      const poprzedniWskazywany = kontroler.userData.wskazywany

      if (poprzedniWskazywany !== nowyWskazywany) {
        if (
          poprzedniWskazywany !== null &&
          drugiKontroler.userData.wskazywany !== poprzedniWskazywany &&
          drugiKontroler.userData.trzymany !== poprzedniWskazywany &&
          poprzedniWskazywany.userData.czasWZlymPojemniku === 0
        ) {
          poprzedniWskazywany.material.emissive.setHex(
            poprzedniWskazywany.userData.zaliczona ? 0x114411 : 0x000000
          )
        }

        if (
          nowyWskazywany !== null &&
          drugiKontroler.userData.trzymany !== nowyWskazywany &&
          nowyWskazywany.userData.czasWZlymPojemniku === 0
        ) {
          nowyWskazywany.material.emissive.setHex(0x333333)
        }

        kontroler.userData.wskazywany = nowyWskazywany
      }

      kontroler.userData.linia.scale.z =
        trafienia.length > 0 ? trafienia[0].distance : DOMYSLNA_DLUGOSC_LINII
    })
  }

  return {
    kontroler0: kontrolery[0],
    kontroler1: kontrolery[1],
    aktualizujPredkosci,
    aktualizujTrzymaneObiekty,
    aktualizujWskazywanie
  }
}