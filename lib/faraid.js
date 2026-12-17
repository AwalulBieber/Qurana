'use strict';

/*
 * QURANA Faraid engine — conservative supported scope.
 * Mazhab Syafi'i; conservative supported scope includes spouse, parents,
 * children, uterine siblings, and guarded paternal-sibling subsets.
 * Unsupported heirs and unresolved residue/'aul are rejected, never guessed.
 */
(function(root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.QuranaFaraid = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function() {
  const SUPPORTED = ['husband', 'wife', 'father', 'mother', 'paternalGrandmother', 'maternalGrandmother', 'son', 'daughter', 'fullBrother', 'fullSister', 'paternalBrother', 'paternalSister', 'uterineBrother', 'uterineSister'];
  const ADVANCED = [
    'paternalGrandfather',
    'grandson', 'granddaughter',
    'fullNephew', 'paternalNephew', 'fullUncle', 'paternalUncle',
    'fullCousin', 'paternalCousin'
  ];

  function calculate(heirs, estate) {
    if (!heirs || !Number.isFinite(estate) || estate < 0) {
      return { ok: false, code: 'INVALID_INPUT', message: 'Data ahli waris atau nilai harta tidak valid.' };
    }
    const h = {};
    for (const key of [...SUPPORTED, ...ADVANCED]) {
      const value = heirs[key] == null ? 0 : Number(heirs[key]);
      if (!Number.isInteger(value) || value < 0) {
        return { ok: false, code: 'INVALID_COUNT', message: 'Jumlah ahli waris harus bilangan bulat non-negatif.' };
      }
      h[key] = value;
    }
    if (h.husband > 1 || h.wife > 4 || h.father > 1 || h.mother > 1 || h.paternalGrandmother > 1 || h.maternalGrandmother > 1 || (h.husband && h.wife)) {
      return { ok: false, code: 'INVALID_FAMILY', message: 'Susunan pasangan atau orang tua tidak valid.' };
    }
    const advanced = ADVANCED.filter(key => h[key] > 0);
    if (advanced.length) {
      return { ok: false, code: 'ADVANCED_HEIRS', heirs: advanced, message: 'Ahli waris lanjutan memerlukan pemeriksaan hijab dan kaidah khusus.' };
    }
    if (!SUPPORTED.some(key => h[key] > 0)) {
      return { ok: false, code: 'NO_HEIRS', message: 'Masukkan minimal satu ahli waris.' };
    }

    const descendants = h.son + h.daughter > 0;
    const uterineCount = h.uterineBrother + h.uterineSister;
    const siblingCount = uterineCount + h.fullBrother + h.fullSister + h.paternalBrother + h.paternalSister;
    const uterineBlocked = Boolean(h.father || descendants);
    const blocked = [];
    const markBlocked = (key, reason) => { if (h[key] > 0) blocked.push({ key, count: h[key], reason }); };
    if (h.mother) {
      markBlocked('paternalGrandmother', 'Terhalang oleh ibu');
      markBlocked('maternalGrandmother', 'Terhalang oleh ibu');
    } else if (h.father) {
      markBlocked('paternalGrandmother', 'Terhalang oleh ayah');
    }
    const paternalGrandmotherEligible = h.paternalGrandmother > 0 && !h.mother && !h.father;
    const maternalGrandmotherEligible = h.maternalGrandmother > 0 && !h.mother;
    if (uterineBlocked) {
      markBlocked('uterineBrother', h.father ? 'Terhalang oleh ayah' : 'Terhalang oleh keturunan');
      markBlocked('uterineSister', h.father ? 'Terhalang oleh ayah' : 'Terhalang oleh keturunan');
    }
    if (h.father || h.son) {
      const reason = h.father ? 'Terhalang oleh ayah' : 'Terhalang oleh anak laki-laki';
      ['fullBrother','fullSister','paternalBrother','paternalSister'].forEach(key => markBlocked(key, reason));
    } else {
      if (h.fullBrother) {
        markBlocked('paternalBrother', 'Terhalang oleh saudara laki-laki kandung');
        markBlocked('paternalSister', 'Terhalang oleh saudara laki-laki kandung');
      } else if (h.daughter && h.fullSister) {
        markBlocked('paternalBrother', 'Terhalang oleh saudara perempuan kandung yang menjadi ashabah ma’al ghayr');
        markBlocked('paternalSister', 'Terhalang oleh saudara perempuan kandung yang menjadi ashabah ma’al ghayr');
      } else if (!h.paternalBrother && h.fullSister >= 2) {
        markBlocked('paternalSister', 'Terhalang oleh dua saudara perempuan kandung atau lebih');
      }
    }
    if (h.husband && h.mother && uterineCount >= 2 && (h.fullBrother || h.fullSister)) {
      return { ok: false, code: 'MUSYTARAKAH', message: 'Kasus musytarakah memerlukan pembagian khusus menurut pendapat Faraid yang dipilih. Hasil otomatis ditahan.' };
    }
    const shares = [];
    let fixed = 0;
    const add = (key, name, count, fraction, amount) => {
      if (count > 0) {
        shares.push({ key, name, count, fraction, amount });
        fixed += amount;
      }
    };
    const applyAwl = () => ({
      ok: true,
      estate,
      method: 'awl',
      blocked,
      shares: shares.map(item => ({
        ...item,
        fraction: item.fraction + ' · disesuaikan ‘aul',
        amount: item.amount * (estate / fixed)
      })),
      total: estate
    });

    if (h.husband) add('husband', 'Suami', 1, descendants ? '1/4' : '1/2', estate * (descendants ? 1/4 : 1/2));
    if (h.wife) add('wife', 'Istri (dibagi bersama)', h.wife, descendants ? '1/8' : '1/4', estate * (descendants ? 1/8 : 1/4));

    if (h.mother) {
      let amount, fraction;
      if (descendants || siblingCount >= 2) {
        amount = estate / 6; fraction = '1/6';
      } else if (h.father && (h.husband || h.wife)) {
        const spouse = estate * (h.husband ? 1/2 : 1/4);
        amount = (estate - spouse) / 3;
        fraction = '1/3 sisa setelah bagian pasangan';
      } else {
        amount = estate / 3; fraction = '1/3';
      }
      add('mother', 'Ibu', 1, fraction, amount);
    }

    // Eligible grandmothers share one sixth collectively; a single eligible grandmother receives it all.
    const eligibleGrandmothers = Number(paternalGrandmotherEligible) + Number(maternalGrandmotherEligible);
    if (eligibleGrandmothers > 0) {
      const perGrandmother = estate / 6 / eligibleGrandmothers;
      if (paternalGrandmotherEligible) add('paternalGrandmother', 'Nenek dari ayah', 1, eligibleGrandmothers === 1 ? '1/6' : 'bagian bersama 1/6', perGrandmother);
      if (maternalGrandmotherEligible) add('maternalGrandmother', 'Nenek dari ibu', 1, eligibleGrandmothers === 1 ? '1/6' : 'bagian bersama 1/6', perGrandmother);
    }

    if (h.father && descendants) add('father', 'Ayah', 1, '1/6', estate / 6);

    // Uterine siblings: one receives 1/6; two or more share 1/3 equally.
    // They are blocked by a direct descendant or the father.
    if (uterineCount > 0 && !uterineBlocked) {
      const amount = estate * (uterineCount === 1 ? 1/6 : 1/3);
      const perPerson = amount / uterineCount;
      if (h.uterineBrother) shares.push({ key: 'uterineBrother', name: 'Saudara laki-laki seibu', count: h.uterineBrother, fraction: uterineCount === 1 ? '1/6' : 'bagian bersama 1/3', amount: perPerson * h.uterineBrother });
      if (h.uterineSister) shares.push({ key: 'uterineSister', name: 'Saudara perempuan seibu', count: h.uterineSister, fraction: uterineCount === 1 ? '1/6' : 'bagian bersama 1/3', amount: perPerson * h.uterineSister });
      fixed += amount;
    }

    let remaining = estate - fixed;
    if (remaining < -0.005) return applyAwl();
    if (remaining < 0) remaining = 0;

    if (h.son) {
      const units = h.son * 2 + h.daughter;
      if (remaining > 0) {
        if (h.son) shares.push({ key: 'son', name: 'Anak laki-laki', count: h.son, fraction: '2 bagian per orang', amount: remaining * (h.son * 2 / units) });
        if (h.daughter) shares.push({ key: 'daughter', name: 'Anak perempuan', count: h.daughter, fraction: '1 bagian per orang', amount: remaining * (h.daughter / units) });
        remaining = 0;
      }
    } else if (h.daughter) {
      const daughterAmount = estate * (h.daughter === 1 ? 1/2 : 2/3);
      add('daughter', 'Anak perempuan', h.daughter, h.daughter === 1 ? '1/2' : '2/3 bersama', daughterAmount);
      remaining = estate - fixed;
      if (remaining < -0.005) return applyAwl();
      if (h.father && remaining > 0) {
        shares.push({ key: 'father-residue', name: 'Ayah (ashabah)', count: 1, fraction: '1/6 dan sisa', amount: remaining });
        remaining = 0;
      } else if (!h.father && (h.fullBrother || h.fullSister) && remaining > 0) {
        const units = h.fullBrother * 2 + h.fullSister;
        if (h.fullBrother) shares.push({ key: 'fullBrother', name: 'Saudara laki-laki kandung (ashabah)', count: h.fullBrother, fraction: '2 bagian per orang', amount: remaining * (2 * h.fullBrother / units) });
        if (h.fullSister) shares.push({ key: 'fullSister', name: h.fullBrother ? 'Saudara perempuan kandung (ashabah)' : 'Saudara perempuan kandung (ashabah ma’al ghayr)', count: h.fullSister, fraction: h.fullBrother ? '1 bagian per orang' : 'Ashabah bersama anak perempuan', amount: remaining * (h.fullSister / units) });
        remaining = 0;
      } else if (!h.father && (h.paternalBrother || h.paternalSister) && remaining > 0) {
        const units = h.paternalBrother * 2 + h.paternalSister;
        if (h.paternalBrother) shares.push({ key: 'paternalBrother', name: 'Saudara laki-laki sebapak (ashabah ma’al ghayr)', count: h.paternalBrother, fraction: '2 bagian per orang', amount: remaining * (2 * h.paternalBrother / units) });
        if (h.paternalSister) shares.push({ key: 'paternalSister', name: 'Saudara perempuan sebapak (ashabah ma’al ghayr)', count: h.paternalSister, fraction: h.paternalBrother ? '1 bagian per orang' : 'Sisa dibagi rata', amount: remaining * (h.paternalSister / units) });
        remaining = 0;
      }
    } else if (h.father && remaining > 0) {
      shares.push({ key: 'father-residue', name: 'Ayah (ashabah)', count: 1, fraction: 'Sisa', amount: remaining });
      remaining = 0;
    } else if ((h.fullBrother || h.fullSister) && remaining > 0) {
      if (h.fullBrother) {
        const units = h.fullBrother * 2 + h.fullSister;
        shares.push({ key: 'fullBrother', name: 'Saudara laki-laki kandung (ashabah)', count: h.fullBrother, fraction: '2 bagian per orang', amount: remaining * (2 * h.fullBrother / units) });
        if (h.fullSister) shares.push({ key: 'fullSister', name: 'Saudara perempuan kandung (ashabah)', count: h.fullSister, fraction: '1 bagian per orang', amount: remaining * (h.fullSister / units) });
        remaining = 0;
      } else if (h.fullSister) {
        const sisterAmount = estate * (h.fullSister === 1 ? 1/2 : 2/3);
        add('fullSister', 'Saudara perempuan kandung', h.fullSister, h.fullSister === 1 ? '1/2' : '2/3 bersama', sisterAmount);
        remaining = estate - fixed;
        if (remaining < -0.005) return applyAwl();
        if (h.paternalBrother && remaining > 0) {
          const units = h.paternalBrother * 2 + h.paternalSister;
          shares.push({ key: 'paternalBrother', name: 'Saudara laki-laki sebapak (ashabah)', count: h.paternalBrother, fraction: '2 bagian per orang dari sisa', amount: remaining * (2 * h.paternalBrother / units) });
          if (h.paternalSister) shares.push({ key: 'paternalSister', name: 'Saudara perempuan sebapak (ashabah)', count: h.paternalSister, fraction: '1 bagian per orang dari sisa', amount: remaining * (h.paternalSister / units) });
          remaining = 0;
        } else if (h.paternalSister && h.fullSister === 1) {
          const complement = estate / 6;
          shares.push({ key: 'paternalSister', name: 'Saudara perempuan sebapak', count: h.paternalSister, fraction: '1/6 pelengkap 2/3', amount: complement });
          fixed += complement;
          if (fixed > estate + 0.005) return applyAwl();
          remaining = estate - fixed;
        }
      }
    } else if ((h.paternalBrother || h.paternalSister) && remaining > 0) {
      if (h.paternalBrother) {
        const units = h.paternalBrother * 2 + h.paternalSister;
        shares.push({ key: 'paternalBrother', name: 'Saudara laki-laki sebapak (ashabah)', count: h.paternalBrother, fraction: '2 bagian per orang', amount: remaining * (2 * h.paternalBrother / units) });
        if (h.paternalSister) shares.push({ key: 'paternalSister', name: 'Saudara perempuan sebapak (ashabah bi al-ghayr)', count: h.paternalSister, fraction: '1 bagian per orang', amount: remaining * (h.paternalSister / units) });
        remaining = 0;
      } else {
        const amount = estate * (h.paternalSister === 1 ? 1/2 : 2/3);
        add('paternalSister', 'Saudara perempuan sebapak', h.paternalSister, h.paternalSister === 1 ? '1/2' : '2/3 bersama', amount);
        remaining = estate - fixed;
      }
    }

    if (remaining > 0.005) {
      return { ok: false, code: 'RESIDUE', remaining, shares, blocked, message: 'Masih ada sisa harta yang memerlukan analisis ashabah atau radd. Hasil tidak diterbitkan.' };
    }
    return { ok: true, estate, shares, blocked, total: shares.reduce((sum, item) => sum + item.amount, 0) };
  }

  return { calculate, supported: SUPPORTED.slice(), advanced: ADVANCED.slice() };
});
