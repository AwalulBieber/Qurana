'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { calculate } = require('../lib/faraid');

const close = (actual, expected) => assert.ok(Math.abs(actual - expected) < 0.001, actual + ' != ' + expected);

test('suami, ibu, ayah tanpa keturunan — gharrawayn', () => {
  const r = calculate({ husband: 1, mother: 1, father: 1 }, 120);
  assert.equal(r.ok, true);
  close(r.shares.find(x => x.key === 'husband').amount, 60);
  close(r.shares.find(x => x.key === 'mother').amount, 20);
  close(r.shares.find(x => x.key === 'father-residue').amount, 40);
});

test('istri, ibu, ayah tanpa keturunan — gharrawayn', () => {
  const r = calculate({ wife: 1, mother: 1, father: 1 }, 120);
  assert.equal(r.ok, true);
  close(r.shares.find(x => x.key === 'wife').amount, 30);
  close(r.shares.find(x => x.key === 'mother').amount, 30);
  close(r.shares.find(x => x.key === 'father-residue').amount, 60);
});

test('ayah dan ibu bersama anak laki-laki: masing-masing orang tua 1/6', () => {
  const r = calculate({ father: 1, mother: 1, son: 1 }, 120);
  assert.equal(r.ok, true);
  close(r.shares.find(x => x.key === 'father').amount, 20);
  close(r.shares.find(x => x.key === 'mother').amount, 20);
  close(r.shares.find(x => x.key === 'son').amount, 80);
});

test('ayah bersama anak perempuan menerima 1/6 dan sisa', () => {
  const r = calculate({ father: 1, daughter: 1 }, 120);
  assert.equal(r.ok, true);
  close(r.shares.find(x => x.key === 'father').amount, 20);
  close(r.shares.find(x => x.key === 'father-residue').amount, 40);
  close(r.shares.find(x => x.key === 'daughter').amount, 60);
});

test('pasangan dan anak laki-laki membagi sisa dengan rasio 2:1', () => {
  const r = calculate({ wife: 1, son: 1, daughter: 1 }, 120);
  assert.equal(r.ok, true);
  close(r.shares.find(x => x.key === 'wife').amount, 15);
  close(r.shares.find(x => x.key === 'son').amount, 70);
  close(r.shares.find(x => x.key === 'daughter').amount, 35);
});

test('kasus radd tanpa ashabah ditolak, tidak dipaksakan', () => {
  const r = calculate({ husband: 1, daughter: 1 }, 120);
  assert.equal(r.ok, false);
  assert.equal(r.code, 'RESIDUE');
});

test('saudara laki-laki kandung terhalang ayah', () => {
  const r = calculate({ father: 1, fullBrother: 1 }, 120);
  assert.equal(r.ok, true);
  close(r.shares.find(x => x.key === 'father-residue').amount, 120);
  assert.equal(r.shares.some(x => x.key === 'fullBrother'), false);
});

test('jumlah ahli waris tidak bulat ditolak', () => {
  const r = calculate({ son: 1.5 }, 120);
  assert.equal(r.ok, false);
  assert.equal(r.code, 'INVALID_COUNT');
});

test('satu saudara seibu mendapat 1/6 jika tidak terhalang', () => {
  const r = calculate({ husband: 1, mother: 1, uterineBrother: 1 }, 120);
  assert.equal(r.ok, true);
  close(r.shares.find(x => x.key === 'husband').amount, 60);
  close(r.shares.find(x => x.key === 'mother').amount, 40);
  close(r.shares.find(x => x.key === 'uterineBrother').amount, 20);
  close(r.total, 120);
});

test('dua saudara seibu berbagi 1/3 sama rata', () => {
  const r = calculate({ wife: 1, uterineBrother: 1, uterineSister: 1 }, 120);
  assert.equal(r.ok, false);
  assert.equal(r.code, 'RESIDUE');
  close(r.remaining, 50);
});

test('saudara seibu terhalang ayah tetapi mengurangi bagian ibu', () => {
  const r = calculate({ father: 1, mother: 1, uterineBrother: 1, uterineSister: 1 }, 120);
  assert.equal(r.ok, true);
  close(r.shares.find(x => x.key === 'mother').amount, 20);
  close(r.shares.find(x => x.key === 'father-residue').amount, 100);
  assert.equal(r.shares.some(x => x.key.startsWith('uterine')), false);
});

test('saudara seibu terhalang keturunan', () => {
  const r = calculate({ son: 1, uterineBrother: 1 }, 120);
  assert.equal(r.ok, true);
  close(r.shares.find(x => x.key === 'son').amount, 120);
  assert.equal(r.shares.some(x => x.key.startsWith('uterine')), false);
});

test('dua saudara seibu berbagi 1/3 sama rata pada susunan tanpa sisa', () => {
  const r = calculate({ husband: 1, mother: 1, uterineBrother: 1, uterineSister: 1 }, 120);
  assert.equal(r.ok, true);
  close(r.shares.find(x => x.key === 'husband').amount, 60);
  close(r.shares.find(x => x.key === 'mother').amount, 20);
  close(r.shares.find(x => x.key === 'uterineBrother').amount, 20);
  close(r.shares.find(x => x.key === 'uterineSister').amount, 20);
  close(r.total, 120);
});


test('satu saudara laki-laki kandung menjadi ashabah jika tidak terhalang', () => {
  const r = calculate({ fullBrother: 1 }, 120);
  assert.equal(r.ok, true);
  close(r.shares.find(x => x.key === 'fullBrother').amount, 120);
  close(r.total, 120);
});

test('saudara laki-laki kandung mengambil sisa setelah anak perempuan', () => {
  const r = calculate({ daughter: 1, fullBrother: 1 }, 120);
  assert.equal(r.ok, true);
  close(r.shares.find(x => x.key === 'daughter').amount, 60);
  close(r.shares.find(x => x.key === 'fullBrother').amount, 60);
  close(r.total, 120);
});

test('saudara laki-laki kandung terhalang ayah', () => {
  const r = calculate({ father: 1, fullBrother: 1 }, 120);
  assert.equal(r.ok, true);
  close(r.shares.find(x => x.key === 'father-residue').amount, 120);
  assert.equal(r.shares.some(x => x.key === 'fullBrother'), false);
});

test('dua saudara laki-laki kandung berbagi sisa sama rata', () => {
  const r = calculate({ wife: 1, fullBrother: 2 }, 120);
  assert.equal(r.ok, true);
  close(r.shares.find(x => x.key === 'wife').amount, 30);
  close(r.shares.find(x => x.key === 'fullBrother').amount, 90);
  close(r.shares.find(x => x.key === 'fullBrother').amount / 2, 45);
  close(r.total, 120);
});


test('satu saudara perempuan kandung mendapat 1/2 tanpa keturunan atau ayah', () => {
  const r = calculate({ husband: 1, fullSister: 1 }, 120);
  assert.equal(r.ok, true);
  close(r.shares.find(x => x.key === 'husband').amount, 60);
  close(r.shares.find(x => x.key === 'fullSister').amount, 60);
  close(r.total, 120);
});

test('dua saudara perempuan kandung bersama suami diselesaikan dengan aul', () => {
  const r = calculate({ husband: 1, fullSister: 2 }, 120);
  assert.equal(r.ok, true);
  assert.equal(r.method, 'awl');
  close(r.shares.find(x => x.key === 'husband').amount, 120 * 3/7);
  close(r.shares.find(x => x.key === 'fullSister').amount, 120 * 4/7);
  close(r.total, 120);
});

test('saudara perempuan kandung menjadi ashabah ma al ghayr bersama anak perempuan', () => {
  const r = calculate({ daughter: 1, fullSister: 1 }, 120);
  assert.equal(r.ok, true);
  close(r.shares.find(x => x.key === 'daughter').amount, 60);
  close(r.shares.find(x => x.key === 'fullSister').amount, 60);
  close(r.total, 120);
});

test('saudara kandung laki-laki dan perempuan berbagi sisa 2 banding 1', () => {
  const r = calculate({ wife: 1, fullBrother: 1, fullSister: 1 }, 120);
  assert.equal(r.ok, true);
  close(r.shares.find(x => x.key === 'wife').amount, 30);
  close(r.shares.find(x => x.key === 'fullBrother').amount, 60);
  close(r.shares.find(x => x.key === 'fullSister').amount, 30);
  close(r.total, 120);
});

test('saudara perempuan kandung terhalang ayah', () => {
  const r = calculate({ father: 1, fullSister: 1 }, 120);
  assert.equal(r.ok, true);
  close(r.shares.find(x => x.key === 'father-residue').amount, 120);
  assert.equal(r.shares.some(x => x.key === 'fullSister'), false);
});


test('saudara laki-laki sebapak menjadi ashabah jika tidak ada penghalang', () => {
  const r = calculate({ paternalBrother: 1 }, 120);
  assert.equal(r.ok, true);
  close(r.shares.find(x => x.key === 'paternalBrother').amount, 120);
  close(r.total, 120);
});

test('saudara laki-laki sebapak mengambil sisa setelah bagian istri', () => {
  const r = calculate({ wife: 1, paternalBrother: 2 }, 120);
  assert.equal(r.ok, true);
  close(r.shares.find(x => x.key === 'wife').amount, 30);
  close(r.shares.find(x => x.key === 'paternalBrother').amount, 90);
  close(r.shares.find(x => x.key === 'paternalBrother').amount / 2, 45);
  close(r.total, 120);
});

test('saudara laki-laki sebapak mengambil sisa setelah anak perempuan jika tidak ada saudara kandung', () => {
  const r = calculate({ daughter: 1, paternalBrother: 1 }, 120);
  assert.equal(r.ok, true);
  close(r.shares.find(x => x.key === 'daughter').amount, 60);
  close(r.shares.find(x => x.key === 'paternalBrother').amount, 60);
  close(r.total, 120);
});

test('saudara laki-laki sebapak mengambil sisa setelah saudara perempuan kandung mendapat bagian tetap', () => {
  const r = calculate({ fullSister: 1, paternalBrother: 1 }, 120);
  assert.equal(r.ok, true);
  close(r.shares.find(x => x.key === 'fullSister').amount, 60);
  close(r.shares.find(x => x.key === 'paternalBrother').amount, 60);
  close(r.total, 120);
});

test('saudara laki-laki sebapak terhalang oleh saudara laki-laki kandung', () => {
  const r = calculate({ fullBrother: 1, paternalBrother: 1 }, 120);
  assert.equal(r.ok, true);
  close(r.shares.find(x => x.key === 'fullBrother').amount, 120);
  assert.equal(r.shares.some(x => x.key === 'paternalBrother'), false);
});

test('saudara laki-laki sebapak terhalang oleh ayah', () => {
  const r = calculate({ father: 1, paternalBrother: 1 }, 120);
  assert.equal(r.ok, true);
  close(r.shares.find(x => x.key === 'father-residue').amount, 120);
  assert.equal(r.shares.some(x => x.key === 'paternalBrother'), false);
});

test('saudara laki-laki sebapak terhalang oleh saudara perempuan kandung yang menjadi ashabah ma al ghayr', () => {
  const r = calculate({ daughter: 1, fullSister: 1, paternalBrother: 1 }, 120);
  assert.equal(r.ok, true);
  close(r.shares.find(x => x.key === 'daughter').amount, 60);
  close(r.shares.find(x => x.key === 'fullSister').amount, 60);
  assert.equal(r.shares.some(x => x.key === 'paternalBrother'), false);
});

test('saudara perempuan sebapak mendapat 1/2 bersama suami tanpa penghalang', () => {
  const r = calculate({ husband: 1, paternalSister: 1 }, 120);
  assert.equal(r.ok, true);
  close(r.shares.find(x => x.key === 'husband').amount, 60);
  close(r.shares.find(x => x.key === 'paternalSister').amount, 60);
  close(r.total, 120);
});


test('satu saudara perempuan sebapak mendapat 1/2 jika tidak ada penghalang', () => {
  const r = calculate({ husband: 1, paternalSister: 1 }, 120);
  assert.equal(r.ok, true);
  close(r.shares.find(x => x.key === 'husband').amount, 60);
  close(r.shares.find(x => x.key === 'paternalSister').amount, 60);
  close(r.total, 120);
});

test('dua saudara perempuan sebapak mendapat 2/3 bersama', () => {
  const r = calculate({ paternalSister: 2 }, 120);
  assert.equal(r.ok, false);
  assert.equal(r.code, 'RESIDUE');
});

test('saudara perempuan sebapak mendapat 1/6 pelengkap bersama satu saudara perempuan kandung', () => {
  const r = calculate({ fullSister: 1, paternalSister: 1 }, 120);
  assert.equal(r.ok, false);
  assert.equal(r.code, 'RESIDUE');
  close(r.remaining, 40);
});

test('saudara perempuan sebapak menjadi ashabah bersama saudara laki-laki sebapak dengan rasio 2:1', () => {
  const r = calculate({ wife: 1, paternalBrother: 1, paternalSister: 1 }, 120);
  assert.equal(r.ok, true);
  close(r.shares.find(x => x.key === 'wife').amount, 30);
  close(r.shares.find(x => x.key === 'paternalBrother').amount, 60);
  close(r.shares.find(x => x.key === 'paternalSister').amount, 30);
  close(r.total, 120);
});

test('saudara perempuan sebapak menjadi ashabah ma al ghayr bersama anak perempuan', () => {
  const r = calculate({ daughter: 1, paternalSister: 1 }, 120);
  assert.equal(r.ok, true);
  close(r.shares.find(x => x.key === 'daughter').amount, 60);
  close(r.shares.find(x => x.key === 'paternalSister').amount, 60);
  close(r.total, 120);
});

test('saudara perempuan sebapak terhalang dua saudara perempuan kandung', () => {
  const r = calculate({ fullSister: 2, paternalSister: 1 }, 120);
  assert.equal(r.ok, false);
  assert.equal(r.code, 'RESIDUE');
  assert.ok(r.blocked.some(x => x.key === 'paternalSister' && x.reason.includes('dua saudara perempuan kandung')));
});

test('saudara perempuan sebapak terhalang saudara laki-laki kandung', () => {
  const r = calculate({ fullBrother: 1, paternalSister: 1 }, 120);
  assert.equal(r.ok, true);
  assert.equal(r.shares.some(x => x.key === 'paternalSister'), false);
});


test('kasus musytarakah ditahan untuk pemeriksaan khusus', () => {
  const r = calculate({ husband: 1, mother: 1, uterineBrother: 1, uterineSister: 1, fullBrother: 1, fullSister: 1 }, 120);
  assert.equal(r.ok, false);
  assert.equal(r.code, 'MUSYTARAKAH');
});


test('hasil menampilkan ahli waris yang terhalang oleh ayah', () => {
  const r = calculate({ father: 1, fullBrother: 1, paternalSister: 1, uterineBrother: 1 }, 120);
  assert.equal(r.ok, true);
  assert.ok(r.blocked.some(x => x.key === 'fullBrother' && x.reason === 'Terhalang oleh ayah'));
  assert.ok(r.blocked.some(x => x.key === 'paternalSister' && x.reason === 'Terhalang oleh ayah'));
  assert.ok(r.blocked.some(x => x.key === 'uterineBrother' && x.reason === 'Terhalang oleh ayah'));
});


test('aul menyesuaikan bagian saudara perempuan sebapak pelengkap', () => {
  const r = calculate({ husband: 1, fullSister: 1, paternalSister: 1 }, 120);
  assert.equal(r.ok, true);
  assert.equal(r.method, 'awl');
  close(r.shares.find(x => x.key === 'husband').amount, 120 * 3/7);
  close(r.shares.find(x => x.key === 'fullSister').amount, 120 * 3/7);
  close(r.shares.find(x => x.key === 'paternalSister').amount, 120 / 7);
  close(r.total, 120);
});


test('nenek dari ibu mendapat 1/6 bersama anak laki-laki', () => {
  const r = calculate({ maternalGrandmother: 1, son: 1 }, 120);
  assert.equal(r.ok, true);
  close(r.shares.find(x => x.key === 'maternalGrandmother').amount, 20);
  close(r.shares.find(x => x.key === 'son').amount, 100);
  close(r.total, 120);
});

test('dua nenek yang memenuhi syarat berbagi 1/6 secara kolektif', () => {
  const r = calculate({ paternalGrandmother: 1, maternalGrandmother: 1, son: 1 }, 120);
  assert.equal(r.ok, true);
  close(r.shares.find(x => x.key === 'paternalGrandmother').amount, 10);
  close(r.shares.find(x => x.key === 'maternalGrandmother').amount, 10);
  close(r.shares.find(x => x.key === 'son').amount, 100);
  close(r.total, 120);
});

test('ibu menghalangi kedua nenek', () => {
  const r = calculate({ mother: 1, paternalGrandmother: 1, maternalGrandmother: 1, son: 1 }, 120);
  assert.equal(r.ok, true);
  assert.equal(r.shares.some(x => x.key.includes('Grandmother')), false);
  assert.ok(r.blocked.some(x => x.key === 'paternalGrandmother'));
  assert.ok(r.blocked.some(x => x.key === 'maternalGrandmother'));
  close(r.shares.find(x => x.key === 'mother').amount, 20);
  close(r.shares.find(x => x.key === 'son').amount, 100);
});

test('ayah menghalangi nenek dari ayah tetapi tidak nenek dari ibu', () => {
  const r = calculate({ father: 1, paternalGrandmother: 1, maternalGrandmother: 1 }, 120);
  assert.equal(r.ok, true);
  assert.equal(r.shares.some(x => x.key === 'paternalGrandmother'), false);
  close(r.shares.find(x => x.key === 'maternalGrandmother').amount, 20);
  close(r.shares.find(x => x.key === 'father-residue').amount, 100);
  assert.ok(r.blocked.some(x => x.key === 'paternalGrandmother' && x.reason === 'Terhalang oleh ayah'));
});

test('nenek tunggal tanpa ashabah tidak memaksakan sisa melalui radd', () => {
  const r = calculate({ maternalGrandmother: 1 }, 120);
  assert.equal(r.ok, false);
  assert.equal(r.code, 'RESIDUE');
  close(r.shares.find(x => x.key === 'maternalGrandmother').amount, 20);
});
