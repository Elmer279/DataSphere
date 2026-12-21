/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { jsPDF } from 'jspdf';
import QRCode from 'qrcode';
import { TCSD_DEPED_LOGO_BASE64 } from '../assets/tcsd_deped_logo_base64';
import { safeSetItem } from '../utils/safeStorage';

const TITLE = 'Registry of Physical Count of Property, Plant, and Equipment';

const LABELS: Record<string, string> = {
  orgName: 'Organization Name',
  address: 'Address',
  tel: 'Telephone',
  email: 'Email',
  date: 'Day Month Year',
  ref: 'Reference Number',
  schoolYear: 'School Year',
  dept: 'name of department or organization',
  toName: "Sender's Full Name",
  clc: 'Community Learning Center',
  toPos: 'Job Title',
  toOrg: 'Organization Name',
  docVer: 'Date of Submission',
  dateRecv: 'Date received',
  submittedBy: 'Name and organization',
  sigName: 'Full name',
  sigTitle: 'Position',
  sigName2: 'Full name',
  items: 'Count',
  qty: 'Count',
  clcAddr: 'Address of Community Learning Center',
  clcDist: 'District',
  clcSup: "PUBLIC SCHOOLS' DISTRICT SUPERVISOR",
  clcType: 'TYPE',
  sigTitle2: 'Position',
  desc: 'Reference',
};

const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const ARTICLES: Array<[string, string, string]> = [
  ["Teacher's Table", '1060501000', 'Unit'],
  ["Teacher's Chair", '1060501000', 'Unit'],
  ["Learner's Armchair", '1060501000', 'Unit'],
  ['School Desk', '1060501000', 'Unit'],
  ['Office Table', '1060501000', 'Unit'],
  ['Office Chair', '1060501000', 'Unit'],
  ['Filing Cabinet', '1060501000', 'Unit'],
  ['Book Shelf', '1060501000', 'Unit'],
  ['Library Cabinet', '1060501000', 'Unit'],
  ['Steel Cabinet', '1060501000', 'Unit'],
  ['Desktop Computer', '1060701000', 'Unit'],
  ['Laptop Computer', '1060701000', 'Unit'],
  ['Tablet Computer (Tablet PC)', '1060701000', 'Unit'],
  ['Printer', '1060701000', 'Unit'],
  ['Scanner', '1060701000', 'Unit'],
  ['Projector', '1060701000', 'Unit'],
  ['Smart TV', '1060701000', 'Unit'],
  ['Photocopier', '1060701000', 'Unit'],
  ['LCD Monitor', '1060701000', 'Unit'],
  ['Server', '1060701000', 'Unit'],
  ['Router', '1060701000', 'Unit'],
  ['Sound System', '1060701000', 'Set'],
  ['PA System', '1060701000', 'Set'],
  ['Science Equipment', '1060509000', 'Set'],
  ['Mathematics Equipment', '1060509000', 'Set'],
  ['Learning Resource Equipment', '1060509000', 'Set'],
  ['Globe', '1060509000', 'Unit'],
  ['Air Conditioner', '1060401000', 'Unit'],
  ['Electric Fan', '1060401000', 'Unit'],
  ['Water Dispenser', '1060401000', 'Unit'],
  ['Generator Set', '1060401000', 'Unit'],
  ['School Building', '1060101000', 'Building'],
  ['Classroom Building', '1060101000', 'Building'],
  ['Covered Court', '1060101000', 'Structure'],
  ['Perimeter Fence', '1060101000', 'Lot Improvement'],
];

const ARTICLE_NAMES = ARTICLES.map((a) => a[0]);

const SOURCES = [
  'DepEd Procured',
  'LGU Support',
  'NGO Donation',
  'Private Donation',
  'Corporate Donation',
  'Community Donation',
  'Other ALS Source',
];

const REMARKS = [
  'New',
  'Good Condition',
  'Serviceable',
  'Damaged',
  'Worn-Out',
  'Lost',
  'For Replacement',
  'Condemned',
];

const YEARS = Array.from({ length: 15 }, (_, i) => String(2026 + i));

type RowKey =
  | 'article'
  | 'uacs'
  | 'desc'
  | 'prop'
  | 'acq'
  | 'qty'
  | 'unit'
  | 'sy'
  | 'src'
  | 'rem';

interface ColumnDef {
  k: RowKey;
  h: string;
  w: number | string;
  t?: string;
  n?: number;
}

const COLS: ColumnDef[] = [
  { k: 'article', h: 'ARTICLE', w: 230 },
  { k: 'uacs', h: 'UACS OBJECT CODE (auto)', w: 'calc(150px - 1cm)', n: 1 },
  { k: 'desc', h: 'DESCRIPTION', w: 260 },
  { k: 'prop', h: 'PROPERTY NUMBER (auto)', w: 'calc(190px + 2cm)' },
  { k: 'acq', h: 'DATE ACQUIRED', t: 'date', w: '3cm', n: 1 },
  { k: 'qty', h: 'QTY', t: 'number', w: '2cm', n: 1 },
  { k: 'unit', h: 'UNIT (auto)', w: '2cm', n: 1 },
  { k: 'sy', h: 'YEAR UPDATED', w: '2cm', n: 1 },
  { k: 'src', h: 'SOURCE', w: 190 },
  { k: 'rem', h: 'REMARKS', w: 170 },
];

interface FormRow {
  id: string;
  article: string;
  desc: string;
  acq: string;
  qty: string;
  sy: string;
  src: string;
  rem: string;
}

interface ComputedRow extends FormRow {
  uacs: string;
  unit: string;
  prop: string;
}

const DEFAULT_ORG_NAME = [
  'Republic of the Philippines',
  'Department of Education',
  'Region III - Central Luzon',
  'TARLAC CITY SCHOOLS DIVISION',
  'Alternative Learning System',
].join('\n');

const DEFAULT_ADDRESS = 'Binauganan, Tarlac City 2300';
const DEFAULT_TEL = '(045) 982-4514';
const DEFAULT_EMAIL = 'tarlac.city@deped.gov.ph';
const DEFAULT_SIG2_NAME = 'Elmer V. Fabros';
const DEFAULT_SIG2_TITLE = 'Education Program Specialist II - ALS';

function pad(n: number | string, l: number): string {
  let s = String(n);
  while (s.length < l) s = '0' + s;
  return s;
}

function ascii(s: string): string {
  return String(s)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[^\x20-\x7E]/g, '');
}

function acr(t: string): string {
  return ascii(t)
    .replace(/\(.*?\)/g, '')
    .split(/\s+/)
    .filter((w) => w && !/^(of|for|and|the)$/i.test(w))
    .map((w) => w.charAt(0).toUpperCase())
    .join('')
    .replace(/[^A-Z0-9]/g, '');
}

function fmtShort(v: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v);
  return m ? `${m[2]}/${m[3]}/${m[1]}` : v;
}

function num(x: string): number | null {
  const n = parseFloat(String(x).replace(',', '.'));
  return isNaN(n) ? null : n;
}

function seqKey(y: number | string, code: string): string {
  return `als_ack_seq_${y}_${code}`;
}

function getSeq(y: number | string, code: string): number {
  try {
    return parseInt(localStorage.getItem(seqKey(y, code)) || '0', 10) || 0;
  } catch {
    return 0;
  }
}

function computeGenRef(teacher: string, clc: string): string {
  const d = new Date();
  const y = d.getFullYear();
  const mo = pad(d.getMonth() + 1, 2);
  const da = pad(d.getDate(), 2);
  const code = 'C13' + acr(TITLE) + acr(teacher) + acr(clc);
  return `ALS-${y}-${mo}${da}-${code}-${pad(getSeq(y, code) + 1, 3)}`;
}

function createEmptyRow(suffix: number | string = Math.random()): FormRow {
  return {
    id: `ppe-row-${Date.now()}-${suffix}`,
    article: '',
    desc: '',
    acq: '',
    qty: '',
    sy: '',
    src: '',
    rem: '',
  };
}

function colWidthCss(w: number | string): string {
  return typeof w === 'number' ? `${w}px` : w;
}

export function PhysicalCountPropEquipView() {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const paperRef = useRef<HTMLElement | null>(null);

  const logoSrc = TCSD_DEPED_LOGO_BASE64;
  const [logoValid, setLogoValid] = useState<boolean>(true);

  // Organization & signatory constants for printable report preview & PDF
  const orgName = DEFAULT_ORG_NAME;
  const address = DEFAULT_ADDRESS;
  const tel = DEFAULT_TEL;
  const email = DEFAULT_EMAIL;
  const schoolYear = '';
  const clc = '';
  const sigName = '';
  const sigTitle = '';
  const clcAddr = '';
  const clcDist = '';
  const clcSup = '';
  const clcType = '';
  const sigName2 = DEFAULT_SIG2_NAME;
  const sigTitle2 = DEFAULT_SIG2_TITLE;

  const [rows, setRows] = useState<FormRow[]>(() => [createEmptyRow(1)]);
  const [refSeed, setRefSeed] = useState<number>(0);

  const [bannerMsg, setBannerMsg] = useState<{ type: 'error' | 'info' | 'success'; text: string } | null>(null);
  const [qrPreviewUrl, setQrPreviewUrl] = useState<string>('');

  const refValue = useMemo(() => {
    void refSeed;
    return computeGenRef(sigName, clc);
  }, [sigName, clc, refSeed]);

  // Compute auto fields for rows (uacs, unit, prop)
  const computedRows: ComputedRow[] = useMemo(() => {
    return rows.map((row, idx) => {
      const ar = ARTICLES.find((a) => a[0] === row.article) || null;
      const uacs = ar ? ar[1] : '';
      const unit = ar ? ar[2] : '';
      const yrMatch = /^(\d{4})-/.exec(row.acq.trim());
      const u = uacs.trim();
      const s = row.src.trim().toUpperCase();
      const fund = s === 'MOOE' ? '01' : s === 'SEF' ? '03' : '07';
      const prop =
        yrMatch && u
          ? `07-195-${fund}-${yrMatch[1]}-${u.substring(0, 6)}-${pad(idx + 1, 4)}`
          : '';
      return {
        ...row,
        uacs,
        unit,
        prop,
      };
    });
  }, [rows]);

  // Compute totals (non-empty rows & qty sum)
  const { itemsCountStr, qtySumStr } = useMemo(() => {
    let nI = 0;
    let nQ = 0;
    computedRows.forEach((r) => {
      const any = Boolean(
        r.article.trim() ||
          r.uacs.trim() ||
          r.desc.trim() ||
          r.prop.trim() ||
          r.acq.trim() ||
          r.qty.trim() ||
          r.unit.trim() ||
          r.sy.trim() ||
          r.src.trim() ||
          r.rem.trim()
      );
      if (any) nI++;
      nQ += num(r.qty) || 0;
    });
    return {
      itemsCountStr: nI ? String(nI) : '',
      qtySumStr: nI ? String(Math.round(nQ * 100) / 100) : '',
    };
  }, [computedRows]);

  const showSig2 = Boolean(sigName2.trim() || sigTitle2.trim());

  // QR text & live PNG generation
  const qrPayload = useMemo(() => {
    const t = new Date();
    const today = `${MONTHS[t.getMonth()]} ${pad(t.getDate(), 2)}, ${t.getFullYear()}`;
    return (
      `${ascii(TITLE).toUpperCase()}\n` +
      `School Year: ${ascii(schoolYear.trim() || '-')}\n` +
      `Ref: ${ascii(refValue.trim() || '-')}\n` +
      `Submitted by: ${ascii(sigName.trim() || '-')}\n` +
      `Date: ${today}`
    );
  }, [schoolYear, refValue, sigName]);

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(qrPayload, {
      errorCorrectionLevel: 'L',
      width: 300,
      margin: 1,
    })
      .then((url) => {
        if (active) setQrPreviewUrl(url);
      })
      .catch(() => {
        if (active) setQrPreviewUrl('');
      });
    return () => {
      active = false;
    };
  }, [qrPayload]);

  // Commit reference sequence
  const commitRef = useCallback(() => {
    const m = /^ALS-(\d{4})-\d{4}-([A-Z0-9]+)-(\d{3})$/.exec(refValue.trim());
    if (!m) return;
    try {
      if (+m[3] > getSeq(m[1], m[2])) {
        safeSetItem(seqKey(m[1], m[2]), String(+m[3]));
      }
    } catch {
      // ignore storage errors
    }
  }, [refValue]);

  const docName = useCallback(() => {
    const r = refValue.trim();
    return TITLE + (r ? ` - ${r}` : '');
  }, [refValue]);

  // Print fit calculation (--fit CSS property)
  const fitPrint = useCallback(() => {
    const paperEl = paperRef.current;
    if (!paperEl) return;
    const root = document.documentElement;
    root.style.setProperty('--fit', '1');
    const clone = paperEl.cloneNode(true) as HTMLElement;
    clone.classList.add('measure');
    document.body.appendChild(clone);
    const h = clone.getBoundingClientRect().height;
    document.body.removeChild(clone);
    const avail = ((210 - 10) / 25.4) * 96 - 6; // A4 landscape height minus 0.5 cm margins in px
    root.style.setProperty('--fit', String(h > 0 ? Math.min(1, avail / h) : 1));
  }, []);

  useEffect(() => {
    window.addEventListener('beforeprint', fitPrint);
    return () => window.removeEventListener('beforeprint', fitPrint);
  }, [fitPrint]);

  // Row mutations
  const handleRowChange = (rowId: string, field: keyof FormRow, value: string) => {
    setRows((prev) =>
      prev.map((r) => (r.id === rowId ? { ...r, [field]: value } : r))
    );
  };

  const handleAddRow = () => {
    setRows((prev) => [...prev, createEmptyRow(prev.length + 1)]);
  };

  const handleRemoveRow = (rowId: string) => {
    setRows((prev) => {
      if (prev.length > 1) {
        return prev.filter((r) => r.id !== rowId);
      }
      return [createEmptyRow('cleared')];
    });
  };

  // PDF Builder helpers
  const loadLogoPngForPdf = (): Promise<{ dataUrl: string; w: number; h: number } | null> => {
    return new Promise((resolve) => {
      if (!logoSrc || !logoValid) {
        resolve(null);
        return;
      }
      const im = new Image();
      im.crossOrigin = 'anonymous';
      im.onload = () => {
        try {
          const c = document.createElement('canvas');
          c.width = im.naturalWidth;
          c.height = im.naturalHeight;
          const ctx = c.getContext('2d');
          if (!ctx) {
            resolve(null);
            return;
          }
          ctx.drawImage(im, 0, 0);
          resolve({
            dataUrl: c.toDataURL('image/png'),
            w: c.width,
            h: c.height,
          });
        } catch {
          resolve(null);
        }
      };
      im.onerror = () => resolve(null);
      im.src = logoSrc;
    });
  };

  const runDownloadPdf = async () => {
    commitRef();
    setBannerMsg(null);
    try {
      const logoAsset = await loadLogoPngForPdf();
      let qrPng: string | null = null;
      try {
        qrPng = await QRCode.toDataURL(qrPayload, {
          errorCorrectionLevel: 'L',
          width: 600,
          margin: 1,
        });
      } catch {
        qrPng = null;
      }

      const v: Record<string, string> = {
        orgName: orgName.trim(),
        address: address.trim(),
        tel: tel.trim(),
        email: email.trim(),
        schoolYear: schoolYear.trim(),
        ref: refValue.trim(),
        items: itemsCountStr,
        qty: qtySumStr,
        clc: clc.trim(),
        clcAddr,
        clcDist,
        clcSup,
        clcType,
        sigName: sigName.trim(),
        sigTitle: sigTitle.trim(),
        sigName2: sigName2.trim(),
        sigTitle2: sigTitle2.trim(),
      };

      const g = (k: string) => v[k] || `[${LABELS[k] || k}]`;
      const CW = [11, 32, 22, 58, 38, 18, 12, 12, 14, 18, 22];

      const drawDoc = (k: number) => {
        const doc = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'landscape' });
        const M = 20;
        const W = 257;
        const TOP = 12;
        const BOTTOM = 198;
        let y = TOP;

        const need = (h: number) => {
          if (y + h > BOTTOM) {
            doc.addPage();
            y = TOP;
          }
        };

        const lines = (
          text: string,
          size: number,
          style?: string,
          x?: number,
          w?: number
        ) => {
          const fs = size * k;
          doc.setFont('times', style || 'normal');
          doc.setFontSize(fs);
          const lh = fs * 0.3528 * 1.45;
          doc.splitTextToSize(text, w || W).forEach((l: string) => {
            need(lh);
            doc.text(l, x || M, y);
            y += lh;
          });
        };

        const tfs = 6.5 * k;
        const tlh = tfs * 0.3528 * 1.25;

        const nLines = (txt: string, w: number, style?: string, fz?: number) => {
          doc.setFont('times', style || 'normal');
          doc.setFontSize(fz || tfs);
          return Math.max(1, doc.splitTextToSize(String(txt || ''), w - 1.6).length);
        };

        const cell = (
          x: number,
          yy: number,
          w: number,
          h: number,
          txt: string,
          style?: string,
          align?: 'left' | 'center',
          fz?: number
        ) => {
          const fs2 = fz || tfs;
          const lh2 = fs2 * 0.3528 * 1.25;
          doc.setLineWidth(0.2);
          doc.rect(x, yy, w, h);
          doc.setFont('times', style || 'normal');
          doc.setFontSize(fs2);
          const ls = doc.splitTextToSize(String(txt || ''), w - 1.6) as string[];
          const ty = yy + (h - ls.length * lh2) / 2 + lh2 * 0.78;
          ls.forEach((l, i) => {
            if (align === 'left') doc.text(l, x + 0.8, ty + i * lh2);
            else doc.text(l, x + w / 2, ty + i * lh2, { align: 'center' });
          });
        };

        const drawTable = () => {
          let hm = 0;
          const HD = [
            'ITEM NO.',
            'ARTICLE',
            'UACS OBJECT CODE',
            'DESCRIPTION',
            'PROPERTY NUMBER',
            'DATE ACQUIRED',
            'QTY',
            'UNIT',
            'YEAR UPDATED',
            'SOURCE',
            'REMARKS',
          ];
          HD.forEach((t, i) => {
            hm = Math.max(hm, nLines(t, CW[i], 'bold') * tlh + 1.6);
          });
          need(hm + 8 * k);
          const X = [M];
          for (let j = 0; j < CW.length; j++) X.push(X[j] + CW[j]);
          HD.forEach((t, i) => cell(X[i], y, CW[i], hm, t, 'bold'));
          y += hm;

          computedRows.forEach((r, idx) => {
            const vals2 = [
              String(idx + 1),
              r.article.trim(),
              r.uacs.trim(),
              r.desc.trim(),
              r.prop.trim(),
              fmtShort(r.acq.trim()),
              r.qty.trim(),
              r.unit.trim(),
              r.sy.trim(),
              r.src.trim(),
              r.rem.trim(),
            ];
            let mx = 1;
            for (let j = 0; j < vals2.length; j++) {
              mx = Math.max(mx, nLines(vals2[j], CW[j]));
            }
            const rh = mx * tlh + 1.6;
            need(rh);
            for (let j = 0; j < vals2.length; j++) {
              cell(X[j], y, CW[j], rh, vals2[j], 'normal', j === 3 ? 'left' : 'center');
            }
            y += rh;
          });
          y += 4 * k;
        };

        const orgLines = (v.orgName || `[${LABELS.orgName}]`).split(/\n+/);
        const meta = [g('address'), g('tel'), g('email')].join(' | ');
        let top = TOP;
        const logoH = 24 * k;
        if (logoAsset) {
          const sc = Math.min(logoH / logoAsset.w, logoH / logoAsset.h);
          try {
            doc.addImage(
              logoAsset.dataUrl,
              'PNG',
              148.5 - (logoAsset.w * sc) / 2,
              top,
              logoAsset.w * sc,
              logoAsset.h * sc
            );
          } catch {
            // ignore addImage failure
          }
          top += logoH + 3 * k;
        }
        doc.setFont('times', 'bold');
        doc.setFontSize(12 * k);
        orgLines.forEach((l, i) => {
          doc.text(l, 148.5, top + 4 * k + i * 5.4 * k, { align: 'center' });
        });
        doc.setFont('times', 'normal');
        doc.setFontSize(9 * k);
        doc.text(meta, 148.5, top + 4 * k + orgLines.length * 5.4 * k, { align: 'center' });
        y = top + orgLines.length * 5.4 * k + 7 * k;
        doc.setLineWidth(0.6);
        doc.line(M, y, M + W, y);
        y += 8 * k;

        need(12 * k);
        doc.setFont('times', 'bold');
        doc.setFontSize(11 * k);
        doc.text(TITLE, M + W / 2, y, { align: 'center' });
        y += 11 * k * 0.3528 * 1.45;
        doc.setFont('times', 'normal');
        doc.setFontSize(11 * k);
        doc.text(g('schoolYear'), M + W / 2, y, { align: 'center' });
        y += 11 * k * 0.3528 * 1.45 + 3 * k;

        const bx = [
          g('clc'),
          g('clcType'),
          g('clcAddr'),
          g('clcDist'),
          `Total Items: ${g('items')}   Total Quantity: ${g('qty')}`,
        ];
        const rem = W - 8 - 40;
        const bws = [(rem * 1.4) / 3.8, 20, (rem * 1.2) / 3.8, 20, (rem * 1.2) / 3.8];
        const bfs = 8.5 * k;
        const blh = bfs * 0.3528 * 1.25;
        doc.setFont('times', 'normal');
        doc.setFontSize(bfs);
        const bl = bx.map((t, i) => doc.splitTextToSize(String(t), bws[i] - 3) as string[]);
        let bm = 1;
        bl.forEach((a) => {
          bm = Math.max(bm, a.length);
        });
        const bh = Math.max(10 * k, bm * blh + 3);
        need(bh + 4);
        doc.setLineWidth(0.2);
        bl.forEach((ls, i) => {
          let x = M + 2 * i;
          const bw = bws[i];
          for (let q2 = 0; q2 < i; q2++) x += bws[q2];
          doc.rect(x, y, bw, bh);
          const ty = y + (bh - ls.length * blh) / 2 + blh * 0.78;
          ls.forEach((l, j) => {
            doc.text(l, x + bw / 2, ty + j * blh, { align: 'center' });
          });
        });
        y += bh + 4 * k;

        drawTable();

        need(78 * k);
        doc.setFont('times', 'normal');
        doc.setFontSize(11 * k);
        doc.text('Submitted by:', M, y + 8 * k);
        y += 16 * k;
        const ys = y;
        const x2 = M + 210;
        lines(g('sigName'), 11);
        lines(g('sigTitle'), 11);
        const y1 = y;
        if (showSig2) {
          doc.setFont('times', 'normal');
          doc.setFontSize(11 * k);
          doc.text('Submitted to:', x2, ys - 8 * k);
          y = ys;
          lines(g('sigName2'), 11, 'normal', x2, 287 - x2);
          lines(g('sigTitle2'), 11, 'normal', x2, 287 - x2);
          y = Math.max(y, y1);
        }
        y += 2 * k;
        const qSize = 30 * k;
        if (qrPng) {
          try {
            doc.addImage(qrPng, 'PNG', M, y, qSize, qSize);
          } catch {
            // ignore QR addImage error
          }
        }
        y += qSize + 4 * k;
        lines(`Report Reference No.: ${g('ref')}`, 11);
        return doc;
      };

      let doc: jsPDF | null = null;
      for (let k = 1; k >= 0.5; k -= 0.03) {
        doc = drawDoc(k);
        if (doc.getNumberOfPages() === 1) break;
      }
      if (!doc) throw new Error('Unable to render PDF');
      doc.save(`${docName()}.pdf`);
      if (!logoAsset) {
        setBannerMsg({
          type: 'info',
          text: 'The PDF was saved without the logo image.',
        });
      }
    } catch {
      setBannerMsg({
        type: 'error',
        text: 'PDF could not be created. Use Print and choose "Save as PDF" instead.',
      });
    }
  };

  const runPrint = () => {
    fitPrint();
    commitRef();
    const oldTitle = document.title;
    document.title = docName();
    const restoreTitle = () => {
      document.title = oldTitle;
    };
    window.addEventListener('afterprint', restoreTitle, { once: true });
    window.print();
  };

  const handleReset = () => {
    setLogoValid(true);
    setRows([createEmptyRow('reset')]);
    setRefSeed((n) => n + 1);
    setBannerMsg({ type: 'info', text: 'Form reset to defaults.' });
  };

  const renderPlaceholder = (val: string, key: string) => {
    const trimmed = val.trim();
    if (trimmed) return <span>{trimmed}</span>;
    return <span className="ph">[{LABELS[key] || key}]</span>;
  };

  const orgLines = orgName.trim() ? orgName.trim().split(/\n+/) : [];

  return (
    <div ref={rootRef} className="ppe-report-root">
      <style>{`
        .ppe-report-root {
          --bg: #f3f4f6;
          --panel: #ffffff;
          --ink: #1f2937;
          --muted: #6b7280;
          --line: #d1d5db;
          --accent: #1d4ed8;
          --hl: #fef3c7;
          background: var(--bg);
          color: var(--ink);
          font: 15px/1.5 system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
          border-radius: 12px;
        }
        .ppe-report-root * { box-sizing: border-box; }
        .ppe-report-root .ppe-wrap {
          display: grid;
          grid-template-columns: minmax(0, 1fr);
          gap: 20px;
          max-width: 1200px;
          margin: 0 auto;
          padding: 20px;
        }
        .ppe-report-root form.ppe-form {
          background: var(--panel);
          border: 1px solid var(--line);
          border-radius: 10px;
          padding: 18px;
          align-self: start;
          min-width: 0;
        }
        .ppe-report-root h1 { font-size: 18px; margin: 0 0 4px; font-weight: 700; color: var(--ink); }
        .ppe-report-root fieldset {
          border: 0;
          border-top: 1px solid var(--line);
          margin: 14px 0 0;
          padding: 12px 0 0;
          min-width: 0;
        }
        .ppe-report-root legend {
          font-weight: 600;
          font-size: 13px;
          color: var(--accent);
          padding: 0 6px 0 0;
          text-transform: uppercase;
          letter-spacing: .04em;
        }
        .ppe-report-root label {
          display: block;
          font-size: 13px;
          color: var(--muted);
          margin: 8px 0 2px;
        }
        .ppe-report-root input,
        .ppe-report-root textarea,
        .ppe-report-root select {
          width: 100%;
          padding: 8px 10px;
          border: 1px solid var(--line);
          border-radius: 6px;
          background: transparent;
          color: var(--ink);
          font: inherit;
        }
        .ppe-report-root select option { color: #000; background: #fff; }
        .ppe-report-root input:focus,
        .ppe-report-root textarea:focus,
        .ppe-report-root select:focus {
          outline: 2px solid var(--accent);
          outline-offset: -1px;
        }
        .ppe-report-root button.link {
          all: unset;
          cursor: pointer;
          color: var(--accent);
          font-size: 12px;
          margin-left: 6px;
        }
        .ppe-report-root button.link:hover { text-decoration: underline; }
        .ppe-report-root .row { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
        .ppe-report-root .orgrow { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; align-items: start; }
        .ppe-report-root .orgrow > div { min-width: 0; }
        .ppe-report-root .hdr { display: flex; gap: 16px; align-items: center; justify-content: flex-start; }
        .ppe-report-root .hdrtxt { flex: 1 1 0; min-width: 0; }
        .ppe-report-root .syslogo { flex: none; width: 84px; height: 84px; object-fit: contain; display: block; }
        @media (max-width: 700px) {
          .ppe-report-root .syslogo { width: 64px; height: 64px; }
          .ppe-report-root .hdr { flex-direction: column; align-items: flex-start; }
        }
        .ppe-report-root .sysname {
          font-size: 12px;
          font-weight: 700;
          text-transform: uppercase;
          letter-spacing: .06em;
          color: var(--accent);
          margin: 0 0 6px;
        }
        .ppe-report-root .sigrow3 { display: grid; grid-template-columns: 1.3fr 1fr 1fr; gap: 12px; align-items: start; }
        .ppe-report-root .sigrow3 > div { min-width: 0; }
        @media (max-width: 600px) {
          .ppe-report-root .orgrow { grid-template-columns: 1fr; }
          .ppe-report-root .sigrow3 { grid-template-columns: 1fr; }
        }
        .ppe-report-root .btns { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 16px; }
        .ppe-report-root .btns button { flex: 1 1 28%; }
        .ppe-report-root .btns .alt { flex-basis: 28%; }
        .ppe-report-root button.ppe-btn {
          flex: 1;
          padding: 10px;
          border-radius: 6px;
          border: 1px solid var(--accent);
          background: var(--accent);
          color: #fff;
          font: inherit;
          font-weight: 600;
          cursor: pointer;
        }
        .ppe-report-root button.ppe-btn.alt { background: transparent; color: var(--accent); }
        .ppe-report-root button.ppe-btn.mini { flex: none; padding: 6px 12px; font-size: 13px; margin-top: 8px; }

        /* Assessment table (form) */
        .ppe-report-root .tblwrap { overflow-x: auto; border: 1px solid var(--line); border-radius: 6px; }
        .ppe-report-root #dt { border-collapse: collapse; width: max-content; min-width: 100%; }
        .ppe-report-root #dt th {
          font-size: 11px;
          font-weight: 600;
          color: var(--muted);
          text-align: center;
          padding: 6px;
          border-bottom: 1px solid var(--line);
          vertical-align: bottom;
        }
        .ppe-report-root #dt td { padding: 3px; border-bottom: 1px solid var(--line); }
        .ppe-report-root #dt td input { padding: 5px 6px; font-size: 13px; }
        .ppe-report-root #dt td select { padding: 5px 6px; font-size: 13px; }
        .ppe-report-root #dt td.no { text-align: center; color: var(--muted); font-size: 13px; }
        .ppe-report-root #dt th:last-child,
        .ppe-report-root #dt td:last-child { min-width: 30px; width: 30px; text-align: center; }

        /* Printable paper preview (hidden on screen, rendered for print & measurement) */
        .ppe-report-root .paper:not(.measure) {
          display: none;
        }
        .ppe-report-root .paper {
          background: #fff;
          color: #111;
          border: 1px solid var(--line);
          border-radius: 4px;
          padding: 48px 56px;
          font: 14.5px/1.55 Georgia, "Times New Roman", serif;
          box-shadow: 0 2px 10px rgba(0, 0, 0, .08);
          min-width: 0;
        }
        .ppe-report-root .paper .head {
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 8px;
          text-align: center;
          border-bottom: 2px solid #111;
          padding-bottom: 10px;
          margin-bottom: 18px;
        }
        .ppe-report-root .paper .logo { width: 84px; height: 84px; object-fit: contain; display: block; margin: 0 auto; }
        .ppe-report-root .paper .logo.off { visibility: hidden; }
        .ppe-report-root .paper .org { font-size: 12pt; font-weight: bold; line-height: 1.3; }
        .ppe-report-root .paper .org .oe {
          font-family: "Old English Text MT", "Old English Text", "Old English", "UnifrakturCook", serif;
          font-weight: normal;
        }
        .ppe-report-root .paper .meta { font-size: 13px; }
        .ppe-report-root .paper p { margin: 0 0 12px; }
        .ppe-report-root .paper table.res {
          width: 100%;
          border-collapse: collapse;
          table-layout: fixed;
          font-size: 8pt;
          line-height: 1.25;
          margin: 0 0 12px;
        }
        .ppe-report-root .paper table.res th,
        .ppe-report-root .paper table.res td {
          border: 1px solid #111;
          padding: 2px 3px;
          text-align: center;
          word-wrap: break-word;
          overflow-wrap: anywhere;
          vertical-align: middle;
        }
        .ppe-report-root .paper table.res td.l { text-align: left; }
        .ppe-report-root .paper table.res th { font-weight: bold; }
        .ppe-report-root .paper .clcrow { display: flex; gap: 6px; margin: 0 0 12px; }
        .ppe-report-root .paper .clcbox {
          flex: 1 1 0;
          min-width: 0;
          border: 1px solid #111;
          padding: 4px 6px;
          min-height: 46px;
          display: flex;
          align-items: center;
          justify-content: center;
          text-align: center;
          font-size: 9pt;
          line-height: 1.25;
          overflow-wrap: anywhere;
        }
        .ppe-report-root .ph { background: var(--hl); color: #92400e; padding: 0 2px; border-radius: 2px; }
        .ppe-report-root .sigwrap { display: flex; margin-top: 22px; break-inside: avoid; page-break-inside: avoid; }
        .ppe-report-root .sig { min-width: 0; }
        .ppe-report-root .nt { margin: 6px 0; }
        .ppe-report-root .qrbox { display: inline-block; text-align: center; font-size: 11px; line-height: 1.2; margin: 4px 0 8px; }
        .ppe-report-root #qr { width: 120px; height: 120px; margin: 0 auto 3px; }
        .ppe-report-root #qr img { width: 120px; height: 120px; display: block; }

        .paper.measure {
          position: absolute;
          left: -10000px;
          top: 0;
          width: calc(297mm - 1cm);
          padding: 0;
          border: 0;
          box-shadow: none;
          visibility: hidden;
          font: 11pt/1.55 Georgia, "Times New Roman", serif;
          background: #fff;
          color: #111;
        }
        .paper.measure .org { font-size: 11pt; }
        .paper.measure .head { display: flex; flex-direction: column; align-items: center; gap: 8px; text-align: center; border-bottom: 2px solid #111; padding-bottom: 10px; margin-bottom: 18px; }
        .paper.measure .logo { width: 84px; height: 84px; object-fit: contain; display: block; margin: 0 auto; }
        .paper.measure .meta { font-size: 13px; }
        .paper.measure p { margin: 0 0 12px; }
        .paper.measure table.res { width: 100%; border-collapse: collapse; table-layout: fixed; font-size: 8pt; line-height: 1.25; margin: 0 0 12px; }
        .paper.measure table.res th, .paper.measure table.res td { border: 1px solid #111; padding: 2px 3px; text-align: center; word-wrap: break-word; overflow-wrap: anywhere; vertical-align: middle; }
        .paper.measure table.res td.l { text-align: left; }
        .paper.measure .clcrow { display: flex; gap: 6px; margin: 0 0 12px; }
        .paper.measure .clcbox { flex: 1 1 0; min-width: 0; border: 1px solid #111; padding: 4px 6px; min-height: 46px; display: flex; align-items: center; justify-content: center; text-align: center; font-size: 9pt; line-height: 1.25; overflow-wrap: anywhere; }
        .paper.measure .sigwrap { display: flex; margin-top: 22px; }
        .paper.measure .nt { margin: 6px 0; }
        .paper.measure .qrbox { display: inline-block; text-align: center; font-size: 11px; line-height: 1.2; margin: 4px 0 8px; }
        .paper.measure #qr { width: 120px; height: 120px; margin: 0 auto 3px; }
        .paper.measure #qr img { width: 120px; height: 120px; display: block; }

        @media print {
          @page { size: A4 landscape; margin: 0.5cm 0.5cm 0.5cm 0.5cm; }
          .ppe-report-root { background: #fff !important; border-radius: 0 !important; }
          .ppe-report-root .ppe-wrap { display: block !important; padding: 0 !important; margin: 0 !important; max-width: none !important; }
          .ppe-report-root form.ppe-form { display: none !important; }
          .ppe-report-root .paper {
            display: block !important;
            border: 0 !important;
            box-shadow: none !important;
            padding: 0 !important;
            margin: 0 !important;
            zoom: var(--fit, 1);
            font-family: Georgia, "Times New Roman", serif !important;
            font-size: 11pt !important;
          }
          .ppe-report-root .paper .org { font-size: 11pt !important; }
          .ppe-report-root .ph { background: none !important; color: inherit !important; }
          .ppe-report-root .ppe-banner { display: none !important; }
        }
      `}</style>

      <div className="ppe-wrap">
        {bannerMsg && (
          <div
            role="status"
            className={`ppe-banner print:hidden flex items-center justify-between gap-3 rounded-lg border px-4 py-2.5 text-xs font-medium ${
              bannerMsg.type === 'error'
                ? 'border-red-300 bg-red-50 text-red-800'
                : bannerMsg.type === 'success'
                ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                : 'border-blue-300 bg-blue-50 text-blue-900'
            }`}
          >
            <span>{bannerMsg.text}</span>
            <button
              type="button"
              onClick={() => setBannerMsg(null)}
              className="text-xs font-bold underline cursor-pointer bg-transparent border-0"
            >
              Dismiss
            </button>
          </div>
        )}

        <form className="ppe-form print:hidden" autoComplete="off" onSubmit={(e) => e.preventDefault()}>
          <div className="hdr" style={{ marginBottom: '12px' }}>
            <div className="hdrtxt">
              <h1>{TITLE}</h1>
            </div>
          </div>

          <div className="tblwrap">
            <table id="dt">
              <thead>
                <tr>
                  <th style={{ minWidth: '70px' }}>ITEM NO.</th>
                  {COLS.map((c) => {
                    const w = colWidthCss(c.w);
                    return (
                      <th
                        key={c.k}
                        style={{
                          minWidth: w,
                          ...(c.n ? { width: w, maxWidth: w, overflowWrap: 'anywhere' } : {}),
                        }}
                      >
                        {c.h}
                      </th>
                    );
                  })}
                  <th />
                </tr>
              </thead>
              <tbody id="dtBody">
                {computedRows.map((row, idx) => (
                  <tr key={row.id}>
                    <td className="no">{idx + 1}</td>
                    {COLS.map((c) => {
                      const w = colWidthCss(c.w);
                      const tdStyle: React.CSSProperties = {
                        minWidth: w,
                        ...(c.n ? { width: w, maxWidth: w, overflowWrap: 'anywhere' } : {}),
                      };

                      if (c.k === 'article' || c.k === 'sy' || c.k === 'src' || c.k === 'rem') {
                        const options =
                          c.k === 'article'
                            ? ARTICLE_NAMES
                            : c.k === 'sy'
                            ? YEARS
                            : c.k === 'src'
                            ? SOURCES
                            : REMARKS;
                        const placeholderLabel =
                          c.k === 'article'
                            ? 'Select article'
                            : c.k === 'sy'
                            ? 'Select year'
                            : c.k === 'src'
                            ? 'Select source'
                            : 'Select remarks';
                        const val = row[c.k];
                        return (
                          <td key={c.k} style={tdStyle}>
                            <select
                              value={val}
                              onChange={(e) => handleRowChange(row.id, c.k as keyof FormRow, e.target.value)}
                            >
                              <option value="">{placeholderLabel}</option>
                              {options.map((opt) => (
                                <option key={opt} value={opt}>
                                  {opt}
                                </option>
                              ))}
                            </select>
                          </td>
                        );
                      }

                      if (c.k === 'uacs' || c.k === 'prop' || c.k === 'unit') {
                        return (
                          <td key={c.k} style={tdStyle}>
                            <input
                              value={row[c.k]}
                              readOnly
                              tabIndex={-1}
                              title="Generated automatically"
                              style={{ background: 'rgba(128,128,128,.14)' }}
                            />
                          </td>
                        );
                      }

                      return (
                        <td key={c.k} style={tdStyle}>
                          <input
                            type={c.t || 'text'}
                            min={c.k === 'qty' ? '0' : undefined}
                            step={c.k === 'qty' ? '1' : undefined}
                            value={row[c.k as keyof FormRow]}
                            onChange={(e) =>
                              handleRowChange(row.id, c.k as keyof FormRow, e.target.value)
                            }
                          />
                        </td>
                      );
                    })}
                    <td>
                      <button
                        type="button"
                        className="link"
                        title="Remove row"
                        onClick={() => handleRemoveRow(row.id)}
                      >
                        ✕
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <button
            type="button"
            className="ppe-btn alt mini"
            id="addRow"
            onClick={handleAddRow}
          >
            + Add row
          </button>

          <div className="btns">
            <button
              type="button"
              className="ppe-btn"
              id="pdf"
              onClick={runDownloadPdf}
            >
              Download PDF
            </button>
            <button
              type="button"
              className="ppe-btn"
              id="print"
              onClick={runPrint}
            >
              Print
            </button>
            <button type="button" className="ppe-btn alt" id="resetBtn" onClick={handleReset}>
              Reset to defaults
            </button>
          </div>
        </form>

        <main ref={paperRef} className="paper" id="paper">
          <div className="head">
            <img
              id="logo"
              className={`logo${logoValid && logoSrc ? '' : ' off'}`}
              alt="Logo"
              src={logoSrc || undefined}
              onError={() => setLogoValid(false)}
              onLoad={() => setLogoValid(true)}
            />
            <div className="htext">
              <div className={`org${orgLines.length === 0 ? ' ph' : ''}`}>
                {orgLines.length === 0 ? (
                  `[${LABELS.orgName}]`
                ) : (
                  orgLines.map((line, i) => (
                    <div key={i} className={i < 2 ? 'oe' : undefined}>
                      {line}
                    </div>
                  ))
                )}
              </div>
              <div className="meta">
                {renderPlaceholder(address, 'address')} | {renderPlaceholder(tel, 'tel')} |{' '}
                {renderPlaceholder(email, 'email')}
              </div>
            </div>
          </div>

          <p style={{ textAlign: 'center', marginBottom: '2px' }}>
            <strong>{TITLE}</strong>
          </p>
          <p style={{ textAlign: 'center' }}>{renderPlaceholder(schoolYear, 'schoolYear')}</p>

          <div className="clcrow">
            <div className="clcbox" style={{ flex: '1.4 1 0' }}>
              {renderPlaceholder(clc, 'clc')}
            </div>
            <div className="clcbox" style={{ flex: '0 0 2cm' }}>
              {renderPlaceholder(clcType, 'clcType')}
            </div>
            <div className="clcbox" style={{ flex: '1.2 1 0' }}>
              {renderPlaceholder(clcAddr, 'clcAddr')}
            </div>
            <div className="clcbox" style={{ flex: '0 0 2cm' }}>
              {renderPlaceholder(clcDist, 'clcDist')}
            </div>
            <div className="clcbox" style={{ flex: '1.2 1 0' }}>
              Total Items: {renderPlaceholder(itemsCountStr, 'items')}
              <span style={{ display: 'inline-block', width: '0.2cm' }} />
              Total Quantity: {renderPlaceholder(qtySumStr, 'qty')}
            </div>
          </div>

          <table className="res">
            <colgroup>
              <col style={{ width: '4.5%' }} />
              <col style={{ width: '13%' }} />
              <col style={{ width: '8.5%' }} />
              <col style={{ width: '25%' }} />
              <col style={{ width: '14%' }} />
              <col style={{ width: '7%' }} />
              <col style={{ width: '4.5%' }} />
              <col style={{ width: '5%' }} />
              <col style={{ width: '5.5%' }} />
              <col style={{ width: '6.5%' }} />
              <col style={{ width: '6.5%' }} />
            </colgroup>
            <thead>
              <tr>
                <th>ITEM NO.</th>
                <th>ARTICLE</th>
                <th>UACS OBJECT CODE</th>
                <th>DESCRIPTION</th>
                <th>PROPERTY NUMBER</th>
                <th>DATE ACQUIRED</th>
                <th>QTY</th>
                <th>UNIT</th>
                <th>YEAR UPDATED</th>
                <th>SOURCE</th>
                <th>REMARKS</th>
              </tr>
            </thead>
            <tbody id="resBody">
              {computedRows.map((r, idx) => (
                <tr key={r.id}>
                  <td>{idx + 1}</td>
                  <td>{r.article.trim()}</td>
                  <td>{r.uacs.trim()}</td>
                  <td className="l">{r.desc.trim()}</td>
                  <td>{r.prop.trim()}</td>
                  <td>{fmtShort(r.acq.trim())}</td>
                  <td>{r.qty.trim()}</td>
                  <td>{r.unit.trim()}</td>
                  <td>{r.sy.trim()}</td>
                  <td>{r.src.trim()}</td>
                  <td>{r.rem.trim()}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className="sigwrap">
            <div className="sig">
              <div className="sigrow" style={{ display: 'flex', alignItems: 'flex-start', gap: '140px' }}>
                <div>
                  <div>Submitted by:</div>
                  <div className="nt">
                    <div>{renderPlaceholder(sigName, 'sigName')}</div>
                    <div>{renderPlaceholder(sigTitle, 'sigTitle')}</div>
                  </div>
                </div>
                {showSig2 && (
                  <div id="sig2" style={{ position: 'relative', left: '13cm' }}>
                    <div>Submitted to:</div>
                    <div className="nt">
                      <div>{renderPlaceholder(sigName2, 'sigName2')}</div>
                      <div>{renderPlaceholder(sigTitle2, 'sigTitle2')}</div>
                    </div>
                  </div>
                )}
              </div>
              <div className="qrbox">
                <div id="qr">
                  {qrPreviewUrl && <img src={qrPreviewUrl} alt="Report QR Code" />}
                </div>
              </div>
              <div>Report Reference No.: {renderPlaceholder(refValue, 'ref')}</div>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
