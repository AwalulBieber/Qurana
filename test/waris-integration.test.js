'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const packageApi = require('waris');
const engine = packageApi.Waris || packageApi.default || packageApi;
const calculateFaraidh = engine.calculateFaraidh || packageApi.calculateFaraidh;

const emptyHeirs = () => ({
  suami: 0, istri: 0, ayah: 0, ibu: 0,
  kakekAyah: 0, nenekAyah: 0, nenekIbu: 0,
  anakLaki: 0, anakPerempuan: 0,
  cucuLakiDariAnakLaki: 0, cucuPerempuanDariAnakLaki: 0,
  saudaraLakiKandung: 0, saudaraPerempuanKandung: 0,
  saudaraLakiSeayah: 0, saudaraPerempuanSeayah: 0,
  saudaraLakiSeibu: 0, saudaraPerempuanSeibu: 0,
  keponakanLakiDariSaudaraLakiKandung: 0,
  pamanKandung: 0, pamanSeayah: 0
});

test('Waris package exposes the Syafii faraidh engine', () => {
  assert.equal(typeof calculateFaraidh, 'function');
});

test('Waris engine calculates wife and son shares using BigInt', () => {
  const heirs = emptyHeirs();
  heirs.istri = 1;
  heirs.anakLaki = 1;

  const result = calculateFaraidh({
    totalAssets: 1000000000n,
    utang: 0n,
    wasiatFraction: { num: 0n, den: 1n },
    heirs,
    madzhab: 'syafii'
  });

  assert.equal(result.netEstate, 1000000000n);
  assert.equal(result.fardResults.find(item => item.type === 'istri').totalShare, 125000000n);
  assert.equal(result.asabahResults.find(item => item.type === 'anakLaki').totalShare, 875000000n);
  assert.equal(result.totalDistributed, 1000000000n);
});
