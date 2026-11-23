import * as THREE from 'three'
import * as CANNON from 'cannon-es'
import { VRButton } from 'three/addons/webxr/VRButton.js'
import { XRControllerModelFactory } from 'three/addons/webxr/XRControllerModelFactory.js'

const scena = new THREE.Scene()
scena.background = new THREE.Color(0x1a1a24)

const kamera = new THREE.PerspectiveCamera(
  70,
  window.innerWidth / window.innerHeight,
  0.1,
  100
)
kamera.position.set(0, 1.6, 0)
kamera.lookAt(0, 0.8, -0.6)

const renderer = new THREE.WebGLRenderer({ antialias: true })
renderer.setSize(window.innerWidth, window.innerHeight)
renderer.setPixelRatio(window.devicePixelRatio)
renderer.shadowMap.enabled = true
renderer.shadowMap.type = THREE.PCFSoftShadowMap

document.body.appendChild(renderer.domElement)

renderer.xr.enabled = true
document.body.appendChild(VRButton.createButton(renderer))

renderer.xr.setReferenceSpaceType('local-floor')

renderer.xr.addEventListener('sessionstart', () => {
  kamera.position.set(0, 0, 0)
  kamera.rotation.set(0, 0, 0)
})

renderer.xr.addEventListener('sessionend', () => {
  kamera.position.set(0, 1.6, 0)
  kamera.lookAt(0, 0.8, -0.6)
})

window.addEventListener('resize', () => {
  kamera.aspect = window.innerWidth / window.innerHeight
  kamera.updateProjectionMatrix()
  renderer.setSize(window.innerWidth, window.innerHeight)
})

// --- INICJALIZACJA ŚWIATA FIZYCZNEGO (CANNON-ES) ---
const swiatFizyczny = new CANNON.World()
swiatFizyczny.gravity.set(0, -9.81, 0)
swiatFizyczny.broadphase = new CANNON.SAPBroadphase(swiatFizyczny)
swiatFizyczny.allowSleep = true

const matFizycznyDomyslny = new CANNON.Material('domyslny')
const matFizycznyKula = new CANNON.Material('kula')

const kontaktKulaPowierzchnia = new CANNON.ContactMaterial(
  matFizycznyKula,
  matFizycznyDomyslny,
  {
    friction: 0.4,
    restitution: 0.35 // lekka sprężystość przy uderzeniu o stół lub ściankę pojemnika
  }
)

const kontaktKulaKula = new CANNON.ContactMaterial(
  matFizycznyKula,
  matFizycznyKula,
  {
    friction: 0.3,
    restitution: 0.5
  }
)

swiatFizyczny.addContactMaterial(kontaktKulaPowierzchnia)
swiatFizyczny.addContactMaterial(kontaktKulaKula)

// --- OŚWIETLENIE ---
const swiatloWypelniajace = new THREE.HemisphereLight(0xdfe6f0, 0x404048, 1.2)
scena.add(swiatloWypelniajace)

const swiatloKierunkowe = new THREE.DirectionalLight(0xffffff, 1.8)
swiatloKierunkowe.position.set(2, 4, 2)
swiatloKierunkowe.castShadow = true
swiatloKierunkowe.shadow.mapSize.set(1024, 1024)
swiatloKierunkowe.shadow.camera.near = 0.5
swiatloKierunkowe.shadow.camera.far = 20
swiatloKierunkowe.shadow.camera.left = -2.5
swiatloKierunkowe.shadow.camera.right = 2.5
swiatloKierunkowe.shadow.camera.top = 2.5
swiatloKierunkowe.shadow.camera.bottom = -2.5
scena.add(swiatloKierunkowe)

// --- PODŁOGA (THREE.JS + CANNON) ---
const podlogaGeometria = new THREE.PlaneGeometry(6, 6)
const podlogaMaterial = new THREE.MeshStandardMaterial({ color: 0x30303a, roughness: 0.8 })
const podloga = new THREE.Mesh(podlogaGeometria, podlogaMaterial)
podloga.rotation.x = -Math.PI / 2
podloga.position.y = 0
podloga.receiveShadow = true
scena.add(podloga)

const cialoPodlogi = new CANNON.Body({
  mass: 0,
  material: matFizycznyDomyslny,
  shape: new CANNON.Plane()
})
cialoPodlogi.quaternion.setFromEuler(-Math.PI / 2, 0, 0)
swiatFizyczny.addBody(cialoPodlogi)

// --- SZEŚCIAN WZORCOWY ---
const wzorzecGeometria = new THREE.BoxGeometry(1.0, 1.0, 1.0)
const wzorzecMaterial = new THREE.MeshStandardMaterial({
  color: 0x00ffcc,
  wireframe: true
})
const szescianWzorcowy = new THREE.Mesh(wzorzecGeometria, wzorzecMaterial)
szescianWzorcowy.position.set(1.5, 0.5, -1.2)
scena.add(szescianWzorcowy)

// --- STÓŁ (THREE.JS + CANNON) ---
const stolGeometria = new THREE.BoxGeometry(1.4, 0.8, 0.65)
const stolMaterial = new THREE.MeshStandardMaterial({ color: 0x4a3625, roughness: 0.6 })
const stol = new THREE.Mesh(stolGeometria, stolMaterial)
stol.position.set(0, 0.4, -0.55)
stol.castShadow = true
stol.receiveShadow = true
scena.add(stol)

const cialoStolu = new CANNON.Body({
  mass: 0,
  material: matFizycznyDomyslny,
  shape: new CANNON.Box(new CANNON.Vec3(1.4 / 2, 0.8 / 2, 0.65 / 2)),
  position: new CANNON.Vec3(0, 0.4, -0.55)
})
swiatFizyczny.addBody(cialoStolu)

// --- OTWARTE POJEMNIKI (GRAFIKA + ZŁOŻONE BRYŁY FIZYCZNE) ---
function utworzPojemnik(szer, wys, gleb, material, pozycja, grubosc = 0.01) {
  const grupa = new THREE.Group()
  grupa.position.copy(pozycja)
  const wysScianki = wys - grubosc

  // Statyczne ciało fizyczne pojemnika złożone z 5 prostopadłościanów (dno + 4 ścianki)
  const cialoPojemnika = new CANNON.Body({
    mass: 0,
    material: matFizycznyDomyslny,
    position: new CANNON.Vec3(pozycja.x, pozycja.y, pozycja.z)
  })

  // 1. Dno
  const dno = new THREE.Mesh(new THREE.BoxGeometry(szer, grubosc, gleb), material)
  dno.position.set(0, grubosc / 2, 0)
  grupa.add(dno)
  cialoPojemnika.addShape(
    new CANNON.Box(new CANNON.Vec3(szer / 2, grubosc / 2, gleb / 2)),
    new CANNON.Vec3(0, grubosc / 2, 0)
  )

  // 2. Ścianka przednia i tylna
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

  // 3. Ścianka lewa i prawa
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

  scena.add(grupa)
  swiatFizyczny.addBody(cialoPojemnika)

  return grupa
}

const matPojemnikCzerwony = new THREE.MeshStandardMaterial({ color: 0xee4444, roughness: 0.4 })
const matPojemnikNiebieski = new THREE.MeshStandardMaterial({ color: 0x4488ee, roughness: 0.4 })

const definicjePojemnikow = [
  { wymiar: [0.20, 0.16, 0.20], material: matPojemnikCzerwony, x: -0.45 },
  { wymiar: [0.12, 0.10, 0.12], material: matPojemnikCzerwony, x: -0.18 },
  { wymiar: [0.20, 0.16, 0.20], material: matPojemnikNiebieski, x: 0.18 },
  { wymiar: [0.12, 0.10, 0.12], material: matPojemnikNiebieski, x: 0.45 }
]

definicjePojemnikow.forEach((p) => {
  utworzPojemnik(
    p.wymiar[0],
    p.wymiar[1],
    p.wymiar[2],
    p.material,
    new THREE.Vector3(p.x, 0.8, -0.68)
  )
})

// --- KULE Z FIZYKĄ (DUŻE 0.13 m NIE ZMIESZCZĄ SIĘ W MAŁYM POJEMNIKU 0.10 m) ---
const obiektyKul = []
const definicjeKul = [
  { srednica: 0.13, kolor: 0xee4444, x: -0.35, masa: 0.25 },
  { srednica: 0.05, kolor: 0xee4444, x: -0.20, masa: 0.08 },
  { srednica: 0.13, kolor: 0x4488ee, x: -0.05, masa: 0.25 },
  { srednica: 0.05, kolor: 0x4488ee, x: 0.10, masa: 0.08 },
  { srednica: 0.13, kolor: 0xee4444, x: 0.25, masa: 0.25 },
  { srednica: 0.05, kolor: 0x4488ee, x: 0.40, masa: 0.08 }
]

definicjeKul.forEach((k) => {
  const promien = k.srednica / 2
  const geom = new THREE.SphereGeometry(promien, 24, 24)
  const mat = new THREE.MeshStandardMaterial({ color: k.kolor, roughness: 0.2 })
  const kula = new THREE.Mesh(geom, mat)

  const pozycjaStartowa = new THREE.Vector3(k.x, 0.8 + promien + 0.02, -0.42)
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
  obiektyKul.push(kula)
})

function zresetujKule() {
  obiektyKul.forEach((kula) => {
    const cialo = kula.userData.cialo
    const start = kula.userData.pozycjaStartowa
    cialo.type = CANNON.Body.DYNAMIC
    cialo.velocity.set(0, 0, 0)
    cialo.angularVelocity.set(0, 0, 0)
    cialo.position.set(start.x, start.y, start.z)
    cialo.quaternion.set(0, 0, 0, 1)
    cialo.wakeUp()
  })
}

// --- KONTROLERY WEBXR + WSKAZYWANIE + CHWYTANIE Z FIZYKĄ ---
const fabrykaModeli = new XRControllerModelFactory()

const kolorDomyslnyLinii = 0x00ffff
const kolorAktywnyLinii = 0xffaa00
const domyslnaDlugoscLinii = 1.0

const geometriaLinii = new THREE.BufferGeometry().setFromPoints([
  new THREE.Vector3(0, 0, 0),
  new THREE.Vector3(0, 0, -1)
])

function zawibruj(kontroler, moc = 0.4, czasMs = 40) {
  const zrodlo = kontroler.userData.zrodlo
  const aktuator = zrodlo?.gamepad?.hapticActuators?.[0]
  if (aktuator) {
    aktuator.pulse(moc, czasMs)
  }
}

const roboczyWektorSwiata = new THREE.Vector3()
const roboczyKwaternionSwiata = new THREE.Quaternion()

function skonfigurujKontroler(indeks) {
  const kontroler = renderer.xr.getController(indeks)
  scena.add(kontroler)

  const chwyt = renderer.xr.getControllerGrip(indeks)
  chwyt.add(fabrykaModeli.createControllerModel(chwyt))
  scena.add(chwyt)

  const materialLinii = new THREE.LineBasicMaterial({ color: kolorDomyslnyLinii })
  const linia = new THREE.Line(geometriaLinii, materialLinii)
  linia.scale.z = domyslnaDlugoscLinii
  kontroler.add(linia)

  kontroler.userData.linia = linia
  kontroler.userData.wskazywany = null
  kontroler.userData.trzymany = null
  kontroler.userData.poprzedniaPozycja = new THREE.Vector3()
  kontroler.userData.predkoscKontrolera = new THREE.Vector3()

  kontroler.addEventListener('selectstart', () => {
    materialLinii.color.setHex(kolorAktywnyLinii)
  })

  kontroler.addEventListener('selectend', () => {
    materialLinii.color.setHex(kolorDomyslnyLinii)
  })

  // Chwycenie kuli: przełączenie ciała fizycznego na KINEMATIC
  kontroler.addEventListener('squeezestart', () => {
    if (kontroler.userData.trzymany !== null) return

    const obiekt = kontroler.userData.wskazywany
    if (obiekt !== null) {
      const drugiKontroler = kontroler === kontroler0 ? kontroler1 : kontroler0
      if (drugiKontroler.userData.trzymany === obiekt) {
        drugiKontroler.userData.trzymany = null
      }

      const cialo = obiekt.userData.cialo
      cialo.type = CANNON.Body.KINEMATIC
      cialo.velocity.set(0, 0, 0)
      cialo.angularVelocity.set(0, 0, 0)

      kontroler.attach(obiekt)
      kontroler.userData.trzymany = obiekt

      zawibruj(kontroler, 0.5, 50)
      obiekt.material.emissive.setHex(0x665500)
    }
  })

  // Puszczenie kuli: powrót do DYNAMIC i nadanie prędkości rzutu ręki
  kontroler.addEventListener('squeezeend', () => {
    const obiekt = kontroler.userData.trzymany
    if (obiekt !== null) {
      obiekt.getWorldPosition(roboczyWektorSwiata)
      obiekt.getWorldQuaternion(roboczyKwaternionSwiata)

      scena.attach(obiekt)
      kontroler.userData.trzymany = null

      const cialo = obiekt.userData.cialo
      cialo.position.set(roboczyWektorSwiata.x, roboczyWektorSwiata.y, roboczyWektorSwiata.z)
      cialo.quaternion.set(
        roboczyKwaternionSwiata.x,
        roboczyKwaternionSwiata.y,
        roboczyKwaternionSwiata.z,
        roboczyKwaternionSwiata.w
      )
      cialo.type = CANNON.Body.DYNAMIC
      cialo.wakeUp()

      // Przekazanie prędkości kontrolera pozwala rzucać kulami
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

const kontroler0 = skonfigurujKontroler(0)
const kontroler1 = skonfigurujKontroler(1)

const promien = new THREE.Raycaster()
const macierzObrotu = new THREE.Matrix4()

function aktualizujWskazywanie(kontroler, obiekty) {
  if (kontroler.userData.trzymany !== null) {
    kontroler.userData.linia.visible = false
    return
  }
  kontroler.userData.linia.visible = true

  macierzObrotu.identity().extractRotation(kontroler.matrixWorld)
  promien.ray.origin.setFromMatrixPosition(kontroler.matrixWorld)
  promien.ray.direction.set(0, 0, -1).applyMatrix4(macierzObrotu)

  const trafienia = promien.intersectObjects(obiekty, false)
  const nowyWskazywany = trafienia.length > 0 ? trafienia[0].object : null
  const poprzedniWskazywany = kontroler.userData.wskazywany

  if (poprzedniWskazywany !== nowyWskazywany) {
    if (poprzedniWskazywany !== null) {
      const drugiKontroler = kontroler === kontroler0 ? kontroler1 : kontroler0
      if (
        drugiKontroler.userData.wskazywany !== poprzedniWskazywany &&
        drugiKontroler.userData.trzymany !== poprzedniWskazywany
      ) {
        poprzedniWskazywany.material.emissive.setHex(0x000000)
      }
    }

    if (nowyWskazywany !== null) {
      const drugiKontroler = kontroler === kontroler0 ? kontroler1 : kontroler0
      if (drugiKontroler.userData.trzymany !== nowyWskazywany) {
        nowyWskazywany.material.emissive.setHex(0x333333)
      }
    }

    kontroler.userData.wskazywany = nowyWskazywany
  }

  if (trafienia.length > 0) {
    kontroler.userData.linia.scale.z = trafienia[0].distance
  } else {
    kontroler.userData.linia.scale.z = domyslnaDlugoscLinii
  }
}

window.addEventListener('keydown', (e) => {
  const klawisz = e.key.toLowerCase()
  if (klawisz === 'm') {
    console.log('--- STATYSTYKI RENDEROWANIA ---')
    console.log('Wywołania rysowania:', renderer.info.render.calls)
    console.log('Trójkąty:', renderer.info.render.triangles)
    console.log('Programy cieniujące:', renderer.info.programs.length)
  } else if (klawisz === 'r') {
    zresetujKule()
  }
})

let poprzedniCzas = 0

function aktualizujPredkoscKontrolera(kontroler, dt) {
  kontroler.getWorldPosition(roboczyWektorSwiata)
  if (dt > 0) {
    kontroler.userData.predkoscKontrolera
      .subVectors(roboczyWektorSwiata, kontroler.userData.poprzedniaPozycja)
      .divideScalar(dt)
  }
  kontroler.userData.poprzedniaPozycja.copy(roboczyWektorSwiata)
}

renderer.setAnimationLoop((czas) => {
  const dt = poprzedniCzas > 0 ? Math.min((czas - poprzedniCzas) / 1000, 0.05) : 1 / 72
  poprzedniCzas = czas

  aktualizujPredkoscKontrolera(kontroler0, dt)
  aktualizujPredkoscKontrolera(kontroler1, dt)

  // Synchronizacja pozycji trzymanych kul z ciałami kinematycznymi w świecie fizyki
  ;[kontroler0, kontroler1].forEach((kontroler) => {
    const trzymany = kontroler.userData.trzymany
    if (trzymany !== null) {
      trzymany.getWorldPosition(roboczyWektorSwiata)
      trzymany.getWorldQuaternion(roboczyKwaternionSwiata)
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

  // Krok symulacji fizyki
  swiatFizyczny.step(1 / 72, dt, 3)

  // Przepisanie pozycji i obrotu z ciał dynamicznych do siatek Three.js
  obiektyKul.forEach((kula) => {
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

  aktualizujWskazywanie(kontroler0, obiektyKul)
  aktualizujWskazywanie(kontroler1, obiektyKul)

  renderer.render(scena, kamera)
})