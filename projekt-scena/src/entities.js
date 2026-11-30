import * as THREE from 'three'
import * as CANNON from 'https://cdn.jsdelivr.net/npm/cannon-es@0.20.0/dist/cannon-es.js'
import { DEFINICJE_POJEMNIKOW, DEFINICJE_KUL } from './config.js'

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

  // Dno
  const dno = new THREE.Mesh(new THREE.BoxGeometry(szer, grubosc, gleb), material)
  dno.position.set(0, grubosc / 2, 0)
  grupa.add(dno)
  cialoPojemnika.addShape(
    new CANNON.Box(new CANNON.Vec3(szer / 2, grubosc / 2, gleb / 2)),
    new CANNON.Vec3(0, grubosc / 2, 0)
  )

  // Ścianka przednia i tylna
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

  // Ścianka lewa i prawa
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

  const obiektyKul = DEFINICJE_KUL.map((k) => {
    const promien = k.srednica / 2
    const kula = new THREE.Mesh(
      new THREE.SphereGeometry(promien, 24, 24),
      new THREE.MeshStandardMaterial({ color: k.kolor, roughness: 0.2 })
    )

    const pozycjaStartowa = new THREE.Vector3(k.x, 0.8 + promien + 0.02, -0.40)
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
    kula.userData.upuszczenieZliczone = false
    return kula
  })

  return { obiektyPojemnikow, obiektyKul }
}

export function przywrocKuleNaStol(kula, kontroler0, kontroler1) {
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
  kula.userData.upuszczenieZliczone = false

  const czyWskazywana =
    kontroler0?.userData.wskazywany === kula || kontroler1?.userData.wskazywany === kula
  kula.material.emissive.setHex(czyWskazywana ? 0x333333 : 0x000000)
}

export function zresetujEmisjePojemnikow(obiektyPojemnikow) {
  obiektyPojemnikow.forEach((p) => {
    p.userData.material.emissive.setHex(0x000000)
  })
}