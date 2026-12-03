import { test } from 'node:test';
import assert from 'node:assert/strict';
import { companyInfoHtml, companyItems } from '../src/company.ts';

const data = {
  name: 'Rossi',
  legalForm: 'S.r.l.',
  vat: '01234567890',
  address: 'Via Roma 1, 20100 Milano (MI)',
  rea: 'MI-1234567',
  capital: '10.000 € i.v.',
  pec: 'rossi@pec.it',
};

test('CompanyInfo: campi della SPEC in ordine, etichette italiane', () => {
  assert.equal(
    companyInfoHtml(data),
    '<p data-legal="company-info"><span data-legal-field="name">Rossi</span> <span data-legal-field="legal-form">S.r.l.</span> · P.IVA <span data-legal-field="vat">01234567890</span> · Sede legale <span data-legal-field="address">Via Roma 1, 20100 Milano (MI)</span> · REA <span data-legal-field="rea">MI-1234567</span> · Capitale sociale <span data-legal-field="capital">10.000 € i.v.</span> · PEC <span data-legal-field="pec"><a href="mailto:rossi@pec.it">rossi@pec.it</a></span></p>',
  );
});

test('CompanyInfo: inglese, contenitore, classe, escape', () => {
  const html = companyInfoHtml({ name: 'A & <B>', phone: '+39 02 1234' }, { lang: 'en', as: 'address', class: 'f', separator: ' | ' });
  assert.equal(html, '<address data-legal="company-info" class="f"><span data-legal-field="name">A &amp; &lt;B&gt;</span> | Phone <span data-legal-field="phone"><a href="tel:+39021234">+39 02 1234</a></span></address>');
});

test('companyItems salta i campi vuoti e accetta etichette proprie', () => {
  const items = companyItems({ name: 'X', vat: ' ', taxCode: 'XXXYYY' }, 'it', { 'tax-code': 'Cod. fiscale' });
  assert.deepEqual(items.map((i) => [i.field, i.label]), [['name', ''], ['tax-code', 'Cod. fiscale']]);
});
