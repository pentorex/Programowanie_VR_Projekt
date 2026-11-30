import * as THREE from 'three'
import { STAN_GRY, STAN_DRONA } from './config.js'
import { stan } from './state.js'

export function utworzDrona(scena, obiektyPojemnikow) {
  const wezlyGrafu = obiektyPojemnikow.map(
    (pojemnik) => new THREE.Vector3(pojemnik.position.x, 1.24, pojemnik.position.z)
  )

  const dronGrupa = new THREE.Group()
  dronGrupa.position.copy(wezlyGrafu[0])
  scena.add(dronGrupa)

  const dronKorpusMat = new THREE.MeshStandardMaterial({
    color: 0x00ffff,
    emissive: 0x003344,
    roughness: 0.25,
    metalness: 0.6
  })
  const dronKorpus = new THREE.Mesh(new THREE.OctahedronGeometry(0.042, 1), dronKorpusMat)
  dronKorpus.castShadow = true
  dronGrupa.add(dronKorpus)

  const dronPierscien = new THREE.Mesh(
    new THREE.TorusGeometry(0.062, 0.006, 12, 32),
    new THREE.MeshStandardMaterial({ color: 0xd0d8e8, roughness: 0.3, metalness: 0.8 })
  )
  dronPierscien.rotation.x = Math.PI / 2
  dronGrupa.add(dronPierscien)

  const wiazkaSkaneraMat = new THREE.MeshBasicMaterial({
    color: 0xffcc00,
    transparent: true,
    opacity: 0.26,
    depthWrite: false,
    side: THREE.DoubleSide
  })
  const wiazkaSkanera = new THREE.Mesh(
    new THREE.CylinderGeometry(0.015, 0.085, 0.36, 20, 1, true),
    wiazkaSkaneraMat
  )
  wiazkaSkanera.position.y = -0.20
  wiazkaSkanera.visible = false
  dronGrupa.add(wiazkaSkanera)

  const dron = {
    stan: STAN_DRONA.PATROL,
    indeksCelu: 0,
    skanowanyPojemnik: null,
    predkosc: 0.45,
    czasSkanowania: 3.5,
    licznikSkanowania: 0
  }

  const wektorRuchu = new THREE.Vector3()

  function przejdzDoStanu(nowyStan) {
    dron.stan = nowyStan
    dron.licznikSkanowania = 0

    if (nowyStan === STAN_DRONA.PATROL) {
      dron.skanowanyPojemnik = null
      wiazkaSkanera.visible = false
      dronKorpusMat.color.setHex(0x00ffff)
      dronKorpusMat.emissive.setHex(0x003344)
    } else if (nowyStan === STAN_DRONA.SKANOWANIE) {
      dron.skanowanyPojemnik = obiektyPojemnikow[dron.indeksCelu]
      wiazkaSkanera.visible = true
      dronKorpusMat.color.setHex(0xffcc00)
      dronKorpusMat.emissive.setHex(0x553300)
    } else if (nowyStan === STAN_DRONA.ZMIANA_CELU) {
      dron.skanowanyPojemnik = null
      wiazkaSkanera.visible = false
      dronKorpusMat.color.setHex(0xcc44ff)
      dronKorpusMat.emissive.setHex(0x440066)
    }
  }

  function zresetuj() {
    dron.indeksCelu = 0
    dronGrupa.position.copy(wezlyGrafu[0])
    przejdzDoStanu(STAN_DRONA.PATROL)
  }

  function aktualizuj(dt, czasSek) {
    dronPierscien.rotation.z = czasSek * 2.5

    if (stan.stanGry !== STAN_GRY.GRA) {
      wiazkaSkanera.visible = false
      dronGrupa.position.y = 1.24 + Math.sin(czasSek * 2.5) * 0.02
      return
    }

    const cel = wezlyGrafu[dron.indeksCelu]

    switch (dron.stan) {
      case STAN_DRONA.PATROL: {
        wektorRuchu.subVectors(cel, dronGrupa.position)
        const dystans = wektorRuchu.length()
        const krok = dron.predkosc * dt

        if (dystans <= krok || dystans < 0.015) {
          dronGrupa.position.copy(cel)
          przejdzDoStanu(STAN_DRONA.SKANOWANIE)
        } else {
          wektorRuchu.normalize().multiplyScalar(krok)
          dronGrupa.position.add(wektorRuchu)
        }
        break
      }

      case STAN_DRONA.SKANOWANIE: {
        dron.licznikSkanowania += dt
        dronGrupa.position.y = cel.y + Math.sin(czasSek * 7) * 0.012
        wiazkaSkaneraMat.opacity = 0.18 + Math.abs(Math.sin(czasSek * 6)) * 0.16

        if (dron.licznikSkanowania >= dron.czasSkanowania) {
          dronGrupa.position.copy(cel)
          przejdzDoStanu(STAN_DRONA.ZMIANA_CELU)
        }
        break
      }

      case STAN_DRONA.ZMIANA_CELU: {
        let nowyIndeks = Math.floor(Math.random() * wezlyGrafu.length)
        if (nowyIndeks === dron.indeksCelu) {
          nowyIndeks = (dron.indeksCelu + 1) % wezlyGrafu.length
        }
        dron.indeksCelu = nowyIndeks
        przejdzDoStanu(STAN_DRONA.PATROL)
        break
      }
    }
  }

  return { dron, aktualizuj, zresetuj, przejdzDoStanu }
}