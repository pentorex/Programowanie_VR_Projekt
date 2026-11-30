import * as THREE from 'three'
import * as CANNON from 'https://cdn.jsdelivr.net/npm/cannon-es@0.20.0/dist/cannon-es.js'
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
scena.add(kamera) // Kamera dodana do sceny, aby podpięty do niej HUD był zawsze widoczny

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

// --- HUD 3D NA ŚRODKU POLA WIDZENIA (WIDOCZNY RÓWNIEŻ W GOGLACH VR) ---
let liczbaBledow = 0
const MAX_BLEDOW = 3
let graZakonczona = false

const hudCanvas = document.createElement('canvas')
hudCanvas.width = 640
hudCanvas.height = 240
const hudCtx = hudCanvas.getContext('2d')
const hudTekstura = new THREE.CanvasTexture(hudCanvas)

const hudMaterial = new THREE.MeshBasicMaterial({
  map: hudTekstura,
  transparent: true,
  depthTest: false,
  depthWrite: false
})
const hudSiatka = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.17), hudMaterial)
hudSiatka.position.set(0, 0.08, -0.65) // Środek pola widzenia kamery
hudSiatka.renderOrder = 999
kamera.add(hudSiatka)

function aktualizujHUD() {
  hudCtx.clearRect(0, 0, hudCanvas.width, hudCanvas.height)

  if (liczbaBledow === 0 && !graZakonczona) {
    hudTekstura.needsUpdate = true
    return
  }

  // Półprzezroczyste tło panelu
  hudCtx.fillStyle = 'rgba(15, 15, 22, 0.78)'
  hudCtx.beginPath()
  hudCtx.roundRect(12, 12, hudCanvas.width - 24, hudCanvas.height - 24, 18)
  hudCtx.fill()

  // Rysowanie dużych X wyśrodkowanych obok siebie
  hudCtx.font = 'bold 92px sans-serif'
  hudCtx.textAlign = 'center'
  hudCtx.textBaseline = 'top'
  hudCtx.fillStyle = '#ff3333'

  const znakiX = Array(liczbaBledow).fill('X').join('  ')
  hudCtx.fillText(znakiX, hudCanvas.width / 2, 24)

  if (graZakonczona) {
    hudCtx.font = 'bold 34px sans-serif'
    hudCtx.fillStyle = '#ffffff'
    hudCtx.fillText('KONIEC GRY!', hudCanvas.width / 2, 132)

    hudCtx.font = '24px sans-serif'
    hudCtx.fillStyle = '#cccccc'
    hudCtx.fillText('Klawisz R lub oba spusty = restart', hudCanvas.width / 2, 178)
  }

  hudTekstura.needsUpdate = true
}

aktualizujHUD()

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
    restitution: 0.35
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
const STOL_WYMIARY = { szer: 1.4, wys: 0.8, gleb: 0.65 }
const STOL_POZYCJA = new THREE.Vector3(0, 0.4, -0.55)

const stolGeometria = new THREE.BoxGeometry(
  STOL_WYMIARY.szer,
  STOL_WYMIARY.wys,
  STOL_WYMIARY.gleb
)
const stolMaterial = new THREE.MeshStandardMaterial({ color: 0x4a3625, roughness: 0.6 })
const stol = new THREE.Mesh(stolGeometria, stolMaterial)
stol.position.copy(STOL_POZYCJA)
stol.castShadow = true
stol.receiveShadow = true
scena.add(stol)

const cialoStolu = new CANNON.Body({
  mass: 0,
  material: matFizycznyDomyslny,
  shape: new CANNON.Box(
    new CANNON.Vec3(STOL_WYMIARY.szer / 2, STOL_WYMIARY.wys / 2, STOL_WYMIARY.gleb / 2)
  ),
  position: new CANNON.Vec3(STOL_POZYCJA.x, STOL_POZYCJA.y, STOL_POZYCJA.z)
})
swiatFizyczny.addBody(cialoStolu)

// --- OTWARTE POJEMNIKI (GRAFIKA + ZŁOŻONE BRYŁY FIZYCZNE) ---
function utworzPojemnik(szer, wys, gleb, materialBazowy, pozycja, grubosc = 0.01) {
  const grupa = new THREE.Group()
  grupa.position.copy(pozycja)
  const wysScianki = wys - grubosc

  // Klonujemy materiał dla każdego pojemnika osobno, aby mrugał tylko trafiony pojemnik
  const material = materialBazowy.clone()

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

  grupa.userData.wymiary = { szer, wys, gleb, grubosc }
  grupa.userData.material = material
  scena.add(grupa)
  swiatFizyczny.addBody(cialoPojemnika)

  return grupa
}

const matPojemnikCzerwony = new THREE.MeshStandardMaterial({ color: 0xee4444, roughness: 0.4 })
const matPojemnikNiebieski = new THREE.MeshStandardMaterial({ color: 0x4488ee, roughness: 0.4 })

const obiektyPojemnikow = []
const definicjePojemnikow = [
  { wymiar: [0.20, 0.16, 0.20], material: matPojemnikCzerwony, x: -0.45, kolorNazwa: 'czerwony', rozmiarNazwa: 'duzy' },
  { wymiar: [0.12, 0.10, 0.12], material: matPojemnikCzerwony, x: -0.18, kolorNazwa: 'czerwony', rozmiarNazwa: 'maly' },
  { wymiar: [0.20, 0.16, 0.20], material: matPojemnikNiebieski, x: 0.18, kolorNazwa: 'niebieski', rozmiarNazwa: 'duzy' },
  { wymiar: [0.12, 0.10, 0.12], material: matPojemnikNiebieski, x: 0.45, kolorNazwa: 'niebieski', rozmiarNazwa: 'maly' }
]

definicjePojemnikow.forEach((p) => {
  const pojemnik = utworzPojemnik(
    p.wymiar[0],
    p.wymiar[1],
    p.wymiar[2],
    p.material,
    new THREE.Vector3(p.x, 0.8, -0.68)
  )
  pojemnik.userData.kolor = p.kolorNazwa
  pojemnik.userData.rozmiar = p.rozmiarNazwa
  obiektyPojemnikow.push(pojemnik)
})

// --- KULE Z FIZYKĄ ---
const obiektyKul = []
const definicjeKul = [
  { srednica: 0.13, kolor: 0xee4444, x: -0.35, masa: 0.25, kolorNazwa: 'czerwony', rozmiarNazwa: 'duzy' },
  { srednica: 0.05, kolor: 0xee4444, x: -0.20, masa: 0.08, kolorNazwa: 'czerwony', rozmiarNazwa: 'maly' },
  { srednica: 0.13, kolor: 0x4488ee, x: -0.05, masa: 0.25, kolorNazwa: 'niebieski', rozmiarNazwa: 'duzy' },
  { srednica: 0.05, kolor: 0x4488ee, x: 0.10, masa: 0.08, kolorNazwa: 'niebieski', rozmiarNazwa: 'maly' },
  { srednica: 0.13, kolor: 0xee4444, x: 0.25, masa: 0.25, kolorNazwa: 'czerwony', rozmiarNazwa: 'duzy' },
  { srednica: 0.05, kolor: 0x4488ee, x: 0.40, masa: 0.08, kolorNazwa: 'niebieski', rozmiarNazwa: 'maly' }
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
  kula.userData.kolor = k.kolorNazwa
  kula.userData.rozmiar = k.rozmiarNazwa
  kula.userData.promien = promien
  kula.userData.czasNaPodlodze = 0
  kula.userData.czasWZlymPojemniku = 0
  kula.userData.zaliczona = false
  obiektyKul.push(kula)
})

function przywrocKuleNaStol(kula) {
  const cialo = kula.userData.cialo
  const start = kula.userData.pozycjaStartowa

  cialo.type = CANNON.Body.DYNAMIC
  cialo.velocity.set(0, 0, 0)
  cialo.angularVelocity.set(0, 0, 0)
  cialo.position.set(start.x, start.y, start.z)
  cialo.quaternion.set(0, 0, 0, 1)
  cialo.wakeUp()

  kula.position.copy(start)
  kula.quaternion.set(0, 0, 0, 1)
  kula.userData.czasNaPodlodze = 0
  kula.userData.czasWZlymPojemniku = 0
  kula.userData.zaliczona = false

  const czyWskazywana =
    kontroler0.userData.wskazywany === kula || kontroler1.userData.wskazywany === kula
  kula.material.emissive.setHex(czyWskazywana ? 0x333333 : 0x000000)
}

function zresetujGre() {
  if (!graZakonczona) return
  liczbaBledow = 0
  graZakonczona = false
  aktualizujHUD()
  obiektyKul.forEach((kula) => przywrocKuleNaStol(kula))
}

// --- UNIKANIE WCHODZENIA TRZYMANEJ KULI W STÓŁ, PODŁOGĘ I POJEMNIKI ---
function wypchnijKuleZProstopadloscianu(pos, r, minX, maxX, minY, maxY, minZ, maxZ) {
  const najblizszyX = Math.max(minX, Math.min(pos.x, maxX))
  const najblizszyY = Math.max(minY, Math.min(pos.y, maxY))
  const najblizszyZ = Math.max(minZ, Math.min(pos.z, maxZ))

  const dx = pos.x - najblizszyX
  const dy = pos.y - najblizszyY
  const dz = pos.z - najblizszyZ
  const dystansKw = dx * dx + dy * dy + dz * dz

  if (dystansKw >= r * r) return

  if (dystansKw > 1e-8) {
    const dystans = Math.sqrt(dystansKw)
    const penetracja = r - dystans
    pos.x += (dx / dystans) * penetracja
    pos.y += (dy / dystans) * penetracja
    pos.z += (dz / dystans) * penetracja
  } else {
    // Środek kuli znalazł się wewnątrz bryły -> wypychamy po najkrótszej osi (preferując górę)
    const penGora = maxY - pos.y + r
    const penLewo = pos.x - minX + r
    const penPrawo = maxX - pos.x + r
    const penPrzod = maxZ - pos.z + r
    const penTyl = pos.z - minZ + r

    const minPen = Math.min(penGora, penLewo, penPrawo, penPrzod, penTyl)
    if (minPen === penGora) pos.y = maxY + r
    else if (minPen === penLewo) pos.x = minX - r
    else if (minPen === penPrawo) pos.x = maxX + r
    else if (minPen === penPrzod) pos.z = maxZ + r
    else pos.z = minZ - r
  }
}

function ograniczPozycjeTrzymanejKuli(kula, docelowaPozycja) {
  const r = kula.userData.promien

  // 1. Nie pozwól wejść pod podłogę
  if (docelowaPozycja.y < r) {
    docelowaPozycja.y = r
  }

  // 2. Nie pozwól wejść w stół (ani od góry w blat, ani z boku)
  const stolMinX = STOL_POZYCJA.x - STOL_WYMIARY.szer / 2
  const stolMaxX = STOL_POZYCJA.x + STOL_WYMIARY.szer / 2
  const stolMinY = STOL_POZYCJA.y - STOL_WYMIARY.wys / 2
  const stolMaxY = STOL_POZYCJA.y + STOL_WYMIARY.wys / 2
  const stolMinZ = STOL_POZYCJA.z - STOL_WYMIARY.gleb / 2
  const stolMaxZ = STOL_POZYCJA.z + STOL_WYMIARY.gleb / 2

  wypchnijKuleZProstopadloscianu(
    docelowaPozycja,
    r,
    stolMinX,
    stolMaxX,
    stolMinY,
    stolMaxY,
    stolMinZ,
    stolMaxZ
  )

  // 3. Nie pozwól wejść w dno ani 4 ścianki żadnego pojemnika
  for (const pojemnik of obiektyPojemnikow) {
    const w = pojemnik.userData.wymiary
    const px = pojemnik.position.x
    const py = pojemnik.position.y
    const pz = pojemnik.position.z
    const g = w.grubosc

    // Dno pojemnika
    wypchnijKuleZProstopadloscianu(
      docelowaPozycja,
      r,
      px - w.szer / 2,
      px + w.szer / 2,
      py,
      py + g,
      pz - w.gleb / 2,
      pz + w.gleb / 2
    )

    // Ścianka przednia i tylna
    wypchnijKuleZProstopadloscianu(
      docelowaPozycja,
      r,
      px - w.szer / 2,
      px + w.szer / 2,
      py + g,
      py + w.wys,
      pz + w.gleb / 2 - g,
      pz + w.gleb / 2
    )
    wypchnijKuleZProstopadloscianu(
      docelowaPozycja,
      r,
      px - w.szer / 2,
      px + w.szer / 2,
      py + g,
      py + w.wys,
      pz - w.gleb / 2,
      pz - w.gleb / 2 + g
    )

    // Ścianka lewa i prawa
    wypchnijKuleZProstopadloscianu(
      docelowaPozycja,
      r,
      px - w.szer / 2,
      px - w.szer / 2 + g,
      py + g,
      py + w.wys,
      pz - w.gleb / 2 + g,
      pz + w.gleb / 2 - g
    )
    wypchnijKuleZProstopadloscianu(
      docelowaPozycja,
      r,
      px + w.szer / 2 - g,
      px + w.szer / 2,
      py + g,
      py + w.wys,
      pz - w.gleb / 2 + g,
      pz + w.gleb / 2 - g
    )
  }

  // 4. Nie pozwól wejść w inne kule leżące na scenie
  for (const innaKula of obiektyKul) {
    if (innaKula === kula) continue
    const minDystans = r + innaKula.userData.promien
    const dx = docelowaPozycja.x - innaKula.position.x
    const dy = docelowaPozycja.y - innaKula.position.y
    const dz = docelowaPozycja.z - innaKula.position.z
    const distKw = dx * dx + dy * dy + dz * dz

    if (distKw < minDystans * minDystans && distKw > 1e-8) {
      const dist = Math.sqrt(distKw)
      const korekta = minDystans - dist
      docelowaPozycja.x += (dx / dist) * korekta
      docelowaPozycja.y += (dy / dist) * korekta
      docelowaPozycja.z += (dz / dist) * korekta
    }
  }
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

// 2-krotne zamiganie pojemnika oraz 2 impulsy wibracji kontrolerów
function sygnalizujPoprawneOdlozenie(pojemnik) {
  const mat = pojemnik.userData.material
  const czasyMigniec = [0, 160]

  czasyMigniec.forEach((opoznienie) => {
    setTimeout(() => {
      mat.emissive.setHex(0x88ff88)
      zawibruj(kontroler0, 0.7, 75)
      zawibruj(kontroler1, 0.7, 75)

      setTimeout(() => {
        mat.emissive.setHex(0x000000)
      }, 90)
    }, opoznienie)
  })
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
  kontroler.userData.spustWcisniety = false
  kontroler.userData.lokalnePrzesuniecieChwytu = new THREE.Vector3()
  kontroler.userData.poprzedniaPozycja = new THREE.Vector3()
  kontroler.userData.predkoscKontrolera = new THREE.Vector3()

  kontroler.addEventListener('selectstart', () => {
    kontroler.userData.spustWcisniety = true
    materialLinii.color.setHex(kolorAktywnyLinii)

    // W goglach VR jednoczesne wciśnięcie obu spustów po końcu gry resetuje rozgrywkę
    if (
      graZakonczona &&
      kontroler0.userData.spustWcisniety &&
      kontroler1.userData.spustWcisniety
    ) {
      zresetujGre()
    }
  })

  kontroler.addEventListener('selectend', () => {
    kontroler.userData.spustWcisniety = false
    materialLinii.color.setHex(kolorDomyslnyLinii)
  })

  kontroler.addEventListener('squeezestart', () => {
    if (graZakonczona || kontroler.userData.trzymany !== null) return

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

      obiekt.userData.czasNaPodlodze = 0
      obiekt.userData.czasWZlymPojemniku = 0
      obiekt.userData.zaliczona = false

      // Zapamiętujemy lokalne przesunięcie kuli względem kontrolera w chwili chwytu,
      // ale obiekt zostaje w scenie, aby można było korygować kolizje ze stołem i pojemnikami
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

const kontroler0 = skonfigurujKontroler(0)
const kontroler1 = skonfigurujKontroler(1)

// --- WALIDACJA POJEMNIKÓW ORAZ CZASU LEŻENIA NA PODŁODZE ---
const CZAS_POWROTU_ZE_ZLEGO_POJEMNIKA = 3.0 // 3 sekundy
const CZAS_POWROTU_Z_PODLOGI = 5.0 // 5 sekund

function sprawdzWalidacjeKul(dt) {
  if (graZakonczona) return

  obiektyKul.forEach((kula) => {
    if (kontroler0.userData.trzymany === kula || kontroler1.userData.trzymany === kula) {
      kula.userData.czasNaPodlodze = 0
      kula.userData.czasWZlymPojemniku = 0
      return
    }

    const pos = kula.position
    const r = kula.userData.promien

    // 1. Sprawdzenie, czy kula znajduje się wewnątrz któregoś z pojemników
    for (const pojemnik of obiektyPojemnikow) {
      const w = pojemnik.userData.wymiary
      const polSzerWew = w.szer / 2 - w.grubosc
      const polGlebWew = w.gleb / 2 - w.grubosc
      const dnoY = pojemnik.position.y + w.grubosc
      const goraY = pojemnik.position.y + w.wys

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
            przywrocKuleNaStol(kula)

            // Dodajemy duży X na HUD-zie po powrocie kuli ze złego pojemnika
            liczbaBledow = Math.min(MAX_BLEDOW, liczbaBledow + 1)
            if (liczbaBledow >= MAX_BLEDOW) {
              graZakonczona = true
            }
            aktualizujHUD()
          }
        } else if (!kula.userData.zaliczona) {
          kula.userData.zaliczona = true
          kula.userData.czasWZlymPojemniku = 0
          kula.material.emissive.setHex(0x113311)
          sygnalizujPoprawneOdlozenie(pojemnik)
        }
        return
      }
    }

    if (kula.userData.czasWZlymPojemniku > 0) {
      kula.userData.czasWZlymPojemniku = 0
      kula.material.emissive.setHex(0x000000)
    }

    // 2. Sprawdzenie, czy kula leży na podłodze przez co najmniej 5 sekund
    if (pos.y <= r + 0.02) {
      kula.userData.czasNaPodlodze += dt
      if (kula.userData.czasNaPodlodze >= CZAS_POWROTU_Z_PODLOGI) {
        przywrocKuleNaStol(kula)
      }
    } else {
      kula.userData.czasNaPodlodze = 0
    }
  })
}

const promien = new THREE.Raycaster()
const macierzObrotu = new THREE.Matrix4()

function aktualizujWskazywanie(kontroler, obiekty) {
  if (kontroler.userData.trzymany !== null || graZakonczona) {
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
        drugiKontroler.userData.trzymany !== poprzedniWskazywany &&
        poprzedniWskazywany.userData.czasWZlymPojemniku === 0
      ) {
        poprzedniWskazywany.material.emissive.setHex(
          poprzedniWskazywany.userData.zaliczona ? 0x113311 : 0x000000
        )
      }
    }

    if (nowyWskazywany !== null) {
      const drugiKontroler = kontroler === kontroler0 ? kontroler1 : kontroler0
      if (
        drugiKontroler.userData.trzymany !== nowyWskazywany &&
        nowyWskazywany.userData.czasWZlymPojemniku === 0
      ) {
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
  } else if (klawisz === 'r' && graZakonczona) {
    zresetujGre()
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

  // Aktualizacja pozycji trzymanych kul z blokadą przenikania przez stół, podłogę i pojemniki
  ;[kontroler0, kontroler1].forEach((kontroler) => {
    const trzymany = kontroler.userData.trzymany
    if (trzymany !== null) {
      kontroler.updateMatrixWorld(true)
      roboczyWektorSwiata
        .copy(kontroler.userData.lokalnePrzesuniecieChwytu)
        .applyMatrix4(kontroler.matrixWorld)

      // Wypycha kulę, gdyby ręka próbowała wepchnąć ją w stół, podłogę lub ścianki pojemnika
      ograniczPozycjeTrzymanejKuli(trzymany, roboczyWektorSwiata)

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

  sprawdzWalidacjeKul(dt)

  aktualizujWskazywanie(kontroler0, obiektyKul)
  aktualizujWskazywanie(kontroler1, obiektyKul)

  renderer.render(scena, kamera)
})