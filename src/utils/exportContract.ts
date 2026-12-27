import {
  AlignmentType,
  BorderStyle,
  Document,
  Footer,
  Header,
  Packer,
  PageBreak,
  PageNumber,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableLayoutType,
  TableRow,
  TextRun,
  WidthType,
} from 'docx';
import type { ContractData, EscrowCalculation } from '../types/contract';
import { buildContractArticles } from '../data/contractContent';
import {
  formatCircumventionPenaltySummary,
  formatEUR,
  getClientEntityLabel,
  getClientSignerText,
  getClientVatStatusLabel,
  getConsumerChannelLabel,
  getNotaryFeePayerLabel,
  getNotaryLabel,
  getPricingModeLabel,
  getVatRegimeLabel,
  hasAnyPenalty,
  hasCircumventionPenalty,
  isConsumerModeActive,
  TRANSACTION_CATEGORY_LABELS,
} from '../data/defaultContract';

// Font pairing mirroring the on-screen editorial legal design:
// - Cormorant Garamond → Garamond (classic editorial serif display)
// - Public Sans        → Calibri (clean humanist sans-serif body)
// - IBM Plex Mono      → Consolas (tabular monospace for IBAN / codes)
const FONT_DISPLAY = 'Garamond';
const FONT_BODY = 'Calibri';
const FONT_MONO = 'Consolas';

// Exact archival color palette from the web app
const COLOR_INK = '1C1917';
const COLOR_BODY = '292524';
const COLOR_SUBITEM = '44403C';
const COLOR_MUTED = '57534E';
const COLOR_SOFT_MUTED = '78716C';
const COLOR_LAPIS = '1E3A5F';
const COLOR_BRONZE = '78350F';
const COLOR_BORDER = 'DFD9CE';
const COLOR_BORDER_LIGHT = 'ECE7DF';
const COLOR_PAPER = 'FBF9F5';
const COLOR_LIMESTONE = 'F2EEE7';
const COLOR_BRONZE_TINT = 'FBF5EE';

const THIN_BORDER = {
  style: BorderStyle.SINGLE,
  size: 4,
  color: COLOR_BORDER,
};

const INK_RULE = {
  style: BorderStyle.SINGLE,
  size: 8,
  color: COLOR_INK,
};

const NO_BORDER = {
  style: BorderStyle.NONE,
  size: 0,
  color: 'FFFFFF',
};

const CELL_PADDING = {
  top: 110,
  bottom: 110,
  left: 160,
  right: 160,
};

const CARD_PADDING = {
  top: 170,
  bottom: 170,
  left: 200,
  right: 200,
};

function bodyRun(
  text: string,
  options: {
    bold?: boolean;
    italics?: boolean;
    size?: number;
    color?: string;
    characterSpacing?: number;
  } = {}
): TextRun {
  return new TextRun({
    text,
    bold: options.bold,
    italics: options.italics,
    size: options.size ?? 19, // 9.5pt Calibri matches 14px Public Sans crispness
    color: options.color ?? COLOR_BODY,
    font: FONT_BODY,
    characterSpacing: options.characterSpacing,
  });
}

function displayRun(
  text: string,
  options: {
    bold?: boolean;
    italics?: boolean;
    size?: number;
    color?: string;
  } = {}
): TextRun {
  return new TextRun({
    text,
    bold: options.bold ?? true,
    italics: options.italics,
    size: options.size ?? 29, // 14.5pt Garamond matches xl Cormorant Garamond
    color: options.color ?? COLOR_INK,
    font: FONT_DISPLAY,
  });
}

function monoRun(
  text: string,
  options: {
    bold?: boolean;
    size?: number;
    color?: string;
  } = {}
): TextRun {
  return new TextRun({
    text,
    bold: options.bold,
    size: options.size ?? 16, // 8pt Consolas matches 11.5px IBM Plex Mono
    color: options.color ?? COLOR_SUBITEM,
    font: FONT_MONO,
  });
}

function sectionHeading(text: string, accentColor = COLOR_INK): Paragraph {
  return new Paragraph({
    keepNext: true,
    spacing: { before: 300, after: 130 },
    border: {
      bottom: {
        style: BorderStyle.SINGLE,
        size: 6,
        color: COLOR_BORDER,
        space: 4,
      },
    },
    children: [
      displayRun(text, {
        bold: true,
        size: 29, // 14.5pt Garamond
        color: accentColor,
      }),
    ],
  });
}

function annexHeader(kicker: string, title: string): Paragraph[] {
  return [
    new Paragraph({
      spacing: { before: 0, after: 70 },
      children: [
        bodyRun(kicker.toUpperCase(), {
          bold: true,
          size: 15, // 7.5pt tracked bronze kicker
          color: COLOR_BRONZE,
          characterSpacing: 24,
        }),
      ],
    }),
    new Paragraph({
      keepNext: true,
      spacing: { before: 0, after: 220 },
      border: {
        bottom: {
          ...INK_RULE,
          space: 8,
        },
      },
      children: [
        displayRun(title, {
          bold: true,
          size: 36, // 18pt Garamond
          color: COLOR_INK,
        }),
      ],
    }),
  ];
}

function calloutBox(
  runs: TextRun[],
  options: { fill?: string; borderColor?: string } = {}
): Table {
  const bColor = options.borderColor ?? COLOR_BORDER;
  const edge = {
    style: BorderStyle.SINGLE,
    size: 4,
    color: bColor,
  };
  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    layout: TableLayoutType.FIXED,
    rows: [
      new TableRow({
        cantSplit: true,
        children: [
          new TableCell({
            width: { size: 100, type: WidthType.PERCENTAGE },
            margins: { top: 140, bottom: 140, left: 200, right: 200 },
            shading: {
              type: ShadingType.CLEAR,
              fill: options.fill ?? COLOR_PAPER,
              color: 'auto',
            },
            borders: { top: edge, bottom: edge, left: edge, right: edge },
            children: [
              new Paragraph({
                alignment: AlignmentType.BOTH,
                spacing: { before: 0, after: 0, line: 290 },
                children: runs,
              }),
            ],
          }),
        ],
      }),
    ],
  });
}

function keyValueTable(rows: Array<[string, string]>, highlightLast = false): Table {
  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    layout: TableLayoutType.FIXED,
    rows: rows.map(([label, value], index) => {
      const isHighlighted = highlightLast && index === rows.length - 1;
      const fillLabel = isHighlighted ? COLOR_BRONZE_TINT : COLOR_PAPER;
      const fillValue = isHighlighted ? COLOR_BRONZE_TINT : 'FFFFFF';
      return new TableRow({
        cantSplit: true,
        children: [
          new TableCell({
            width: { size: 35, type: WidthType.PERCENTAGE },
            margins: CELL_PADDING,
            shading: {
              type: ShadingType.CLEAR,
              fill: fillLabel,
              color: 'auto',
            },
            borders: {
              top: THIN_BORDER,
              bottom: THIN_BORDER,
              left: THIN_BORDER,
              right: THIN_BORDER,
            },
            children: [
              new Paragraph({
                spacing: { before: 0, after: 0, line: 260 },
                children: [
                  bodyRun(label, {
                    bold: true,
                    size: 18,
                    color: isHighlighted ? COLOR_BRONZE : COLOR_INK,
                  }),
                ],
              }),
            ],
          }),
          new TableCell({
            width: { size: 65, type: WidthType.PERCENTAGE },
            margins: CELL_PADDING,
            shading: {
              type: ShadingType.CLEAR,
              fill: fillValue,
              color: 'auto',
            },
            borders: {
              top: THIN_BORDER,
              bottom: THIN_BORDER,
              left: THIN_BORDER,
              right: THIN_BORDER,
            },
            children: [
              new Paragraph({
                spacing: { before: 0, after: 0, line: 270 },
                children: [
                  bodyRun(value, {
                    size: 18,
                    bold: isHighlighted,
                    color: isHighlighted ? COLOR_BRONZE : COLOR_BODY,
                  }),
                ],
              }),
            ],
          }),
        ],
      });
    }),
  });
}

function partyCardCell(children: Paragraph[]): TableCell {
  return new TableCell({
    width: { size: 48, type: WidthType.PERCENTAGE },
    margins: CARD_PADDING,
    shading: { type: ShadingType.CLEAR, fill: COLOR_PAPER, color: 'auto' },
    borders: {
      top: THIN_BORDER,
      bottom: THIN_BORDER,
      left: THIN_BORDER,
      right: THIN_BORDER,
    },
    children,
  });
}

function spacerCell(widthPct: number): TableCell {
  return new TableCell({
    width: { size: widthPct, type: WidthType.PERCENTAGE },
    margins: { top: 0, bottom: 0, left: 0, right: 0 },
    borders: { top: NO_BORDER, bottom: NO_BORDER, left: NO_BORDER, right: NO_BORDER },
    children: [new Paragraph({ spacing: { before: 0, after: 0 }, children: [] })],
  });
}

function signatureTable(
  place: string,
  date: string,
  clientRep: string,
  providerRep: string,
  includePlaceDate = true
): Array<Paragraph | Table> {
  const blocks: Array<Paragraph | Table> = [];

  if (includePlaceDate) {
    blocks.push(
      new Paragraph({
        spacing: { before: 420, after: 560 },
        keepNext: true,
        border: {
          top: {
            ...INK_RULE,
            space: 14,
          },
        },
        children: [
          bodyRun('V ', { size: 19, color: COLOR_BODY }),
          bodyRun(place, { bold: true, size: 19, color: COLOR_INK }),
          bodyRun(', dňa ', { size: 19, color: COLOR_BODY }),
          bodyRun(date, { bold: true, size: 19, color: COLOR_INK }),
        ],
      })
    );
  } else {
    blocks.push(new Paragraph({ spacing: { before: 520, after: 0 }, children: [] }));
  }

  // Real hairline borders for signature lines (no underscore hacks)
  const lineCell = (role: string, signer: string): TableCell =>
    new TableCell({
      width: { size: 44, type: WidthType.PERCENTAGE },
      margins: { top: 0, bottom: 0, left: 40, right: 40 },
      borders: { top: NO_BORDER, bottom: NO_BORDER, left: NO_BORDER, right: NO_BORDER },
      children: [
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { before: 240, after: 70 },
          border: {
            top: {
              style: BorderStyle.SINGLE,
              size: 6,
              color: COLOR_INK,
              space: 5,
            },
          },
          children: [bodyRun(role, { bold: true, size: 18, color: COLOR_INK })],
        }),
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { before: 0, after: 0 },
          children: [bodyRun(signer, { size: 16, color: COLOR_MUTED })],
        }),
      ],
    });

  blocks.push(
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      layout: TableLayoutType.FIXED,
      rows: [
        new TableRow({
          cantSplit: true,
          children: [
            spacerCell(3),
            lineCell('Objednávateľ', clientRep),
            spacerCell(6),
            lineCell('Poskytovateľ (akvizičný manažér)', providerRep),
            spacerCell(3),
          ],
        }),
      ],
    })
  );

  return blocks;
}

export { buildContractPlainText } from './contractPlainText';

export async function downloadContractDocx(
  data: ContractData,
  calc: EscrowCalculation
): Promise<void> {
  const articles = buildContractArticles(data, calc);
  const isDeferred = data.pricingMode === 'deferred_recommendation';

  const bodyChildren: Array<Paragraph | Table> = [
    // Editorial Document Title Block (matches ContractDocumentView header)
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 40, after: 100 },
      children: [
        bodyRun(`NÁVRH ZMLUVY · EVIDENČNÉ ČÍSLO ${data.contractNumber}`, {
          size: 16,
          color: COLOR_MUTED,
          characterSpacing: 26,
        }),
      ],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 0, after: 110 },
      children: [
        displayRun('Zmluva o obchodnej a akvizičnej spolupráci', {
          bold: true,
          size: 44, // 22pt Garamond matching Cormorant Garamond 3xl/4xl
          color: COLOR_INK,
        }),
      ],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 0, after: 320 },
      border: {
        bottom: {
          ...INK_RULE,
          space: 14,
        },
      },
      children: [
        bodyRun(
          data.clientEntityType === 'fo'
            ? 'uzatvorená ako nepomenovaná zmluva podľa § 269 ods. 2 v spojení s § 262 ods. 1 zákona č. 513/1991 Zb. Obchodný zákonník'
            : 'uzatvorená ako nepomenovaná zmluva podľa § 269 ods. 2 zákona č. 513/1991 Zb. Obchodný zákonník v znení neskorších predpisov',
          { italics: true, size: 19, color: COLOR_MUTED }
        ),
      ],
    }),

    // Two separated Party Cards (matching grid-cols-2 gap-6)
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      layout: TableLayoutType.FIXED,
      rows: [
        new TableRow({
          cantSplit: true,
          children: [
            partyCardCell([
              new Paragraph({
                spacing: { before: 0, after: 80 },
                children: [
                  bodyRun(
                    data.clientEntityType === 'fo'
                      ? '1. Objednávateľ (fyzická osoba)'
                      : '1. Objednávateľ (s.r.o.)',
                    {
                      bold: true,
                      size: 16,
                      color: COLOR_MUTED,
                      characterSpacing: 6,
                    }
                  ),
                ],
              }),
              new Paragraph({
                spacing: { before: 0, after: 55 },
                children: [bodyRun(data.client.name, { bold: true, size: 19, color: COLOR_INK })],
              }),
              ...(data.clientEntityType === 'fo'
                ? [
                    new Paragraph({
                      spacing: { before: 0, after: 30, line: 250 },
                      children: [bodyRun(`Trvalý pobyt: ${data.client.seat}`, { size: 18, color: COLOR_SUBITEM })],
                    }),
                    new Paragraph({
                      spacing: { before: 0, after: 30, line: 250 },
                      children: [
                        bodyRun(`Dátum narodenia: ${data.clientBirthDate}`, { size: 18, color: COLOR_SUBITEM }),
                      ],
                    }),
                    new Paragraph({
                      spacing: { before: 0, after: 30, line: 250 },
                      children: [
                        bodyRun('Status DPH: nie je platiteľom DPH', { size: 18, color: COLOR_SUBITEM }),
                      ],
                    }),
                  ]
                : [
                    new Paragraph({
                      spacing: { before: 0, after: 30, line: 250 },
                      children: [bodyRun(`Sídlo: ${data.client.seat}`, { size: 18, color: COLOR_SUBITEM })],
                    }),
                    new Paragraph({
                      spacing: { before: 0, after: 30, line: 250 },
                      children: [
                        bodyRun(`IČO: ${data.client.ico} · DIČ: ${data.client.dic}`, {
                          size: 18,
                          color: COLOR_SUBITEM,
                        }),
                      ],
                    }),
                    new Paragraph({
                      spacing: { before: 0, after: 30, line: 250 },
                      children: [
                        bodyRun(
                          `IČ DPH: ${
                            data.clientIsVatPayer
                              ? data.client.icdph
                              : 'nie je platiteľom DPH'
                          }`,
                          { size: 18, color: COLOR_SUBITEM }
                        ),
                      ],
                    }),
                    new Paragraph({
                      spacing: { before: 0, after: 30, line: 250 },
                      children: [
                        bodyRun(data.client.register, { size: 17, color: COLOR_MUTED }),
                      ],
                    }),
                    new Paragraph({
                      spacing: { before: 0, after: 30, line: 250 },
                      children: [
                        bodyRun(`Zastúpený: ${data.client.representative}`, { size: 18, color: COLOR_SUBITEM }),
                      ],
                    }),
                  ]),
              new Paragraph({
                spacing: { before: 0, after: 30, line: 250 },
                children: [bodyRun(`E-mail: ${data.client.email}`, { size: 17, color: COLOR_SUBITEM })],
              }),
              new Paragraph({
                spacing: { before: 40, after: 55, line: 240 },
                children: [
                  bodyRun('IBAN: ', { size: 16, color: COLOR_MUTED }),
                  monoRun(data.client.iban, { size: 15, color: COLOR_INK }),
                ],
              }),
              new Paragraph({
                spacing: { before: 0, after: 0 },
                children: [
                  bodyRun('(ďalej len „Objednávateľ“)', {
                    italics: true,
                    size: 16,
                    color: COLOR_MUTED,
                  }),
                ],
              }),
            ]),
            spacerCell(4),
            partyCardCell([
              new Paragraph({
                spacing: { before: 0, after: 80 },
                children: [
                  bodyRun('2. Poskytovateľ (akvizičný manažér)', {
                    bold: true,
                    size: 16,
                    color: COLOR_LAPIS,
                    characterSpacing: 6,
                  }),
                ],
              }),
              new Paragraph({
                spacing: { before: 0, after: 55 },
                children: [
                  bodyRun(data.provider.name, { bold: true, size: 19, color: COLOR_INK }),
                ],
              }),
              new Paragraph({
                spacing: { before: 0, after: 30, line: 250 },
                children: [bodyRun(`Sídlo: ${data.provider.seat}`, { size: 18, color: COLOR_SUBITEM })],
              }),
              new Paragraph({
                spacing: { before: 0, after: 30, line: 250 },
                children: [
                  bodyRun(`IČO: ${data.provider.ico} · DIČ: ${data.provider.dic}`, {
                    size: 18,
                    color: COLOR_SUBITEM,
                  }),
                ],
              }),
              new Paragraph({
                spacing: { before: 0, after: 30, line: 250 },
                children: [bodyRun(`IČ DPH: ${data.provider.icdph}`, { size: 18, color: COLOR_SUBITEM })],
              }),
              new Paragraph({
                spacing: { before: 0, after: 30, line: 250 },
                children: [bodyRun(data.provider.register, { size: 17, color: COLOR_MUTED })],
              }),
              new Paragraph({
                spacing: { before: 0, after: 30, line: 250 },
                children: [bodyRun(`Zastúpený: ${data.provider.representative}`, { size: 18, color: COLOR_SUBITEM })],
              }),
              new Paragraph({
                spacing: { before: 0, after: 30, line: 250 },
                children: [bodyRun(`E-mail: ${data.provider.email}`, { size: 17, color: COLOR_SUBITEM })],
              }),
              new Paragraph({
                spacing: { before: 40, after: 55, line: 240 },
                children: [
                  bodyRun('IBAN: ', { size: 16, color: COLOR_MUTED }),
                  monoRun(data.provider.iban, { size: 15, color: COLOR_INK }),
                ],
              }),
              new Paragraph({
                spacing: { before: 0, after: 0 },
                children: [
                  bodyRun(
                    '(ďalej len „Poskytovateľ“; spolu ďalej len „Zmluvné strany“)',
                    {
                      italics: true,
                      size: 16,
                      color: COLOR_MUTED,
                    }
                  ),
                ],
              }),
            ]),
          ],
        }),
      ],
    }),

    // Subtle hairline separator under parties grid
    new Paragraph({
      spacing: { before: 180, after: 100 },
      border: {
        bottom: {
          style: BorderStyle.SINGLE,
          size: 4,
          color: COLOR_BORDER,
        },
      },
      children: [],
    }),
  ];

  // All Contract Articles
  for (const article of articles) {
    bodyChildren.push(sectionHeading(`${article.number} — ${article.title}`));
    for (const clause of article.clauses) {
      bodyChildren.push(
        new Paragraph({
          alignment: AlignmentType.BOTH,
          spacing: { before: 0, after: 110, line: 305 },
          children: [
            bodyRun(`${clause.code}  `, { bold: true, color: COLOR_INK }),
            bodyRun(clause.text, { color: COLOR_BODY }),
          ],
        })
      );
      if (clause.subitems && clause.subitems.length > 0) {
        for (const sub of clause.subitems) {
          bodyChildren.push(
            new Paragraph({
              alignment: AlignmentType.BOTH,
              indent: { left: 380 },
              spacing: { before: 0, after: 70, line: 285 },
              children: [bodyRun(sub, { size: 18, color: COLOR_SUBITEM })],
            })
          );
        }
      }
    }
  }

  // Contract Signature Block
  bodyChildren.push(
    ...signatureTable(
      data.placeOfSigning,
      data.dateOfSigning,
      getClientSignerText(data),
      data.provider.representative,
      true
    )
  );

  // ── Príloha č. 1 ──────────────────────────────────────────────────────────
  bodyChildren.push(
    new Paragraph({ children: [new PageBreak()] }),
    ...annexHeader(
      `Príloha č. 1 k Zmluve č. ${data.contractNumber}`,
      'Špecifikácia Predmetu prevodu a cenový list'
    )
  );

  const annex1Rows: Array<[string, string]> = [
    ['Kategória transakcie', TRANSACTION_CATEGORY_LABELS[data.transactionCategory]],
    [
      'Objednávateľ / DPH',
      `${getClientEntityLabel(data.clientEntityType)} · ${getClientVatStatusLabel(data)}`,
    ],
    ['Presný opis Predmetu prevodu', data.transactionSubject],
    [
      'Spôsob určenia Kúpnej ceny',
      `${getPricingModeLabel(data.pricingMode)}${
        isDeferred
          ? ` (min. ${data.priceRecommendationNoticeDays} dní pred podpisom Hlavnej zmluvy)`
          : ''
      }`,
    ],
    ['Pevná Cena Objednávateľa (bez DPH)', formatEUR(calc.clientBasePrice)],
    [
      isDeferred
        ? data.includeModelExamples
          ? 'Modelová Kúpna cena (konečná sa odporučí neskôr)'
          : 'Konečná Kúpna cena'
        : 'Ponúkaná Kúpna cena (Kupujúci)',
      isDeferred && !data.includeModelExamples
        ? 'Bude odporúčaná Poskytovateľom pred uzatvorením Kúpnej zmluvy (Čl. III ods. 3.2)'
        : formatEUR(calc.buyerTotalPayment),
    ],
    [
      'DPH',
      data.simplifyVatInContract
        ? 'Rieši sa výlučne v Kúpnej zmluve a u notára (Cena Objednávateľa je vždy bez DPH)'
        : getVatRegimeLabel(data.vatRegime, data.vatRate),
    ],
    [
      isDeferred
        ? data.includeModelExamples
          ? 'Modelová Odmena na výplatu z úschovy'
          : 'Odmena Poskytovateľa (vzorec)'
        : 'Odmena na výplatu z notárskej úschovy',
      isDeferred && !data.includeModelExamples
        ? 'Konečná Kúpna cena − Cena Objednávateľa (Čl. III ods. 3.3)'
        : data.simplifyVatInContract
          ? formatEUR(calc.providerTotalInvoice)
          : `${formatEUR(calc.providerTotalInvoice)} (základ bez DPH: ${formatEUR(calc.providerNetRevenue)}, DPH ${data.vatRate} %: ${formatEUR(calc.providerVatAmount)})`,
    ],
  ];

  if (data.includeCoProviderOption) {
    annex1Rows.push([
      'Delenie Odmeny (ďalšia s.r.o. v 2. zápisnici)',
      data.includeModelExamples || !isDeferred
        ? `Pôvodný Poskytovateľ (${calc.primaryProviderSharePercent} %): ${formatEUR(calc.primaryProviderShareAmount)} · Ďalší Poskytovateľ — ${data.coProviderName}, IČO: ${data.coProviderIco} (${data.coProviderSharePercent} %): ${formatEUR(calc.coProviderShareAmount)}`
        : `Pôvodný Poskytovateľ (${calc.primaryProviderSharePercent} %) · Ďalší Poskytovateľ — ${data.coProviderName}, IČO: ${data.coProviderIco} (${data.coProviderSharePercent} %)`,
    ]);
  }

  annex1Rows.push(
    ['Dohodnutý Notársky úrad', getNotaryLabel(data)],
    ['Úhrada poplatkov za notársku úschovu', getNotaryFeePayerLabel(data.notaryFeePaidBy)],
    [
      data.includeStrictNonCompete
        ? 'Ochranné obdobie / Konkurenčná doložka'
        : 'Ochranné obdobie',
      data.includeStrictNonCompete
        ? `${data.protectionMonths} mesiacov / ${data.nonCompeteMonths} mesiacov`
        : `${data.protectionMonths} mesiacov`,
    ]
  );

  const circumventionOn = hasCircumventionPenalty(data);
  const nonCompetePenaltyOn =
    data.includePenalties && data.includeStrictNonCompete && data.includeNonCompetePenalty;
  const confidentialityPenaltyOn =
    data.includePenalties && data.includeConfidentialityPenalty;
  const anyPenalty = hasAnyPenalty(data);
  const circumventionTierCount = [
    data.includePenaltyPercent,
    data.includePenaltyMultiplier,
    data.includePenaltyMin,
  ].filter(Boolean).length;
  const circumventionSummary = formatCircumventionPenaltySummary(data);

  if (circumventionOn) {
    const labelPrefix = circumventionTierCount > 1 ? 'najvyššia zo súm: ' : '';
    const capPrefix = circumventionTierCount > 1 ? 'Najvyššia zo súm: ' : '';
    annex1Rows.push([
      'Zmluvná pokuta pri obídení Poskytovateľa',
      data.includeModelExamples
        ? `${formatEUR(calc.penaltyAmount)} (${labelPrefix}${circumventionSummary})`
        : `${capPrefix}${circumventionSummary}`,
    ]);
  }
  if (nonCompetePenaltyOn) {
    annex1Rows.push([
      'Pokuta za porušenie konkurenčnej doložky',
      formatEUR(data.nonCompetePenaltyEUR),
    ]);
  }
  if (confidentialityPenaltyOn) {
    annex1Rows.push([
      'Pokuta za porušenie mlčanlivosti',
      formatEUR(data.confidentialityPenaltyEUR),
    ]);
  }

  bodyChildren.push(
    keyValueTable(annex1Rows, anyPenalty),
    ...signatureTable(
      data.placeOfSigning,
      data.dateOfSigning,
      getClientSignerText(data),
      data.provider.representative,
      false
    )
  );

  // ── Príloha č. 2 ──────────────────────────────────────────────────────────
  bodyChildren.push(
    new Paragraph({ children: [new PageBreak()] }),
    ...annexHeader(
      `Príloha č. 2 k Zmluve č. ${data.contractNumber} · Ev. č. ${data.sampleRegistrationId}`,
      'Evidenčný a registračný list oznámeného Kupujúceho'
    ),
    new Paragraph({
      alignment: AlignmentType.BOTH,
      spacing: { before: 0, after: 200, line: 300 },
      children: [
        bodyRun(
          `V súlade s Článkom IV Zmluvy o obchodnej a akvizičnej spolupráci č. ${data.contractNumber} Poskytovateľ týmto písomne oznamuje a registruje nižšie uvedeného potenciálneho Kupujúceho. Dňom odoslania tohto listu na určenú e-mailovú adresu Objednávateľa (${data.notificationEmailClient}) alebo dňom podpisu písomného potvrdenia o jeho odovzdaní a prevzatí Objednávateľom nižšie začína plynúť ${data.priorContactProofDays}-dňová lehota na prípadné preukázanie skoršieho aktívneho kontaktu a ochranné obdobie v trvaní ${data.protectionMonths} mesiacov.`,
          { size: 19, color: COLOR_BODY }
        ),
      ],
    }),
    keyValueTable([
      ['Dátum oznámenia (Okamih registrácie)', data.sampleRegistrationDate],
      ['Identifikácia Kupujúceho', data.sampleBuyerName],
      ['IČO / dátum narodenia', data.sampleBuyerIco],
      ['Kontaktná osoba', data.sampleBuyerContactPerson],
      ['E-mail / Telefón', `${data.sampleBuyerEmail} · ${data.sampleBuyerPhone}`],
      [
        isDeferred ? 'Konečná Kúpna cena' : 'Komunikovaná Kúpna cena',
        isDeferred
          ? 'Bude odporúčaná Poskytovateľom pred uzatvorením Kúpnej zmluvy (Čl. III ods. 3.2)'
          : formatEUR(data.sampleBuyerOfferPrice),
      ],
      ['Predmet prevodu', data.transactionSubject],
    ]),
    new Paragraph({ spacing: { before: 220, after: 0 }, children: [] }),
    calloutBox(
      [
        bodyRun('Upozornenie na ochranu kontaktu: ', {
          bold: true,
          size: 18,
          color: COLOR_BRONZE,
        }),
        bodyRun(
          `Na uvedeného Kupujúceho a všetky jeho prepojené osoby (§ 66a OBZ, §§ 116–117 OZ, zhodný konečný užívateľ výhod) sa vzťahuje ${
            data.includeStrictNonCompete
              ? 'prísna konkurenčná doložka a zákaz priameho obchodu'
              : 'zákaz obchádzania a ochrana pred priamym obchodom'
          } podľa Článku VI Zmluvy. ${
            circumventionOn
              ? data.includeModelExamples
                ? `Pri obídení Poskytovateľa vzniká nárok na zmluvnú pokutu vo výške ${formatEUR(calc.penaltyAmount)} bez vplyvu na nárok na Odmenu a náhradu škody.`
                : `Pri obídení Poskytovateľa vzniká nárok na zmluvnú pokutu podľa Článku VII (${circumventionSummary}) bez vplyvu na nárok na Odmenu a náhradu škody.`
              : anyPenalty
                ? `Pri porušení zmluvných povinností sa uplatnia aktívne zmluvné pokuty podľa Článku VII a súčasne zostáva v plnom rozsahu zachovaný nárok na dohodnutú Odmenu a náhradu vzniknutej škody.`
                : `Pri obídení Poskytovateľa zostáva v plnom rozsahu zachovaný nárok na dohodnutú Odmenu a náhradu vzniknutej škody (Článok VII).`
          }`,
          { size: 18, color: COLOR_BODY }
        ),
      ],
      { fill: COLOR_BRONZE_TINT, borderColor: 'E5D0BA' }
    ),
    new Paragraph({
      spacing: { before: 260, after: 80 },
      children: [
        bodyRun('Písomné potvrdenie o odovzdaní a prevzatí Prílohy č. 2 (pri osobnom/písomnom doručení):', {
          bold: true,
          size: 18,
          color: COLOR_INK,
        }),
      ],
    }),
    new Paragraph({
      spacing: { before: 0, after: 140, line: 280 },
      children: [
        bodyRun(
          'Objednávateľ svojím podpisom potvrdzuje prevzatie tohto vyplneného Evidenčného listu oznámeného Kupujúceho. Podpis zároveň predstavuje Okamih registrácie podľa Článku IV ods. 4.2 Zmluvy.',
          { size: 17, color: COLOR_MUTED, italics: true }
        ),
      ],
    }),
    ...signatureTable(
      data.placeOfSigning,
      data.sampleRegistrationDate,
      `Prevzal (Objednávateľ): ${getClientSignerText(data)}`,
      `Odovzdal (Poskytovateľ): ${data.provider.representative}`,
      false
    )
  );

  // ── Príloha č. 3 ──────────────────────────────────────────────────────────
  bodyChildren.push(
    new Paragraph({ children: [new PageBreak()] }),
    ...annexHeader(
      `Príloha č. 3 k Zmluve č. ${data.contractNumber}`,
      'Rámcové podmienky dvoch notárskych zápisníc'
    ),
    new Paragraph({
      spacing: { before: 0, after: 180 },
      children: [
        bodyRun(
          `Zadanie pre notársky úrad: ${getNotaryLabel(data)} (podľa § 70 a nasl. zákona č. 323/1992 Zb. Notársky poriadok)`,
          { size: 18, color: COLOR_MUTED, italics: true }
        ),
      ],
    }),
    sectionHeading('Zápisnica č. 1 — Hlavný prevod (Kupujúci ↔ Objednávateľ)'),
    new Paragraph({
      alignment: AlignmentType.BOTH,
      spacing: { before: 0, after: 90, line: 295 },
      children: [
        bodyRun('Zložená suma: ', { bold: true, color: COLOR_INK }),
        bodyRun(
          isDeferred && !data.includeModelExamples
            ? 'celá konečná Kúpna cena (podľa Hlavnej zmluvy a Cenového odporúčania) zložená Kupujúcim na osobitný notársky účet.'
            : `celá ${isDeferred ? 'konečná ' : ''}Kúpna cena (${isDeferred ? 'modelovo ' : ''}${formatEUR(calc.buyerTotalPayment)}) zložená Kupujúcim na osobitný notársky účet.`
        ),
      ],
    }),
    new Paragraph({
      alignment: AlignmentType.BOTH,
      spacing: { before: 0, after: 90, line: 295 },
      children: [
        bodyRun('Odkladacie podmienky uvoľnenia: ', { bold: true, color: COLOR_INK }),
        bodyRun(
          'predloženie právoplatného rozhodnutia o povolení vkladu do katastra nehnuteľností (alebo zápisu zmeny spoločníka v obchodnom registri SR) bez ťarchy.'
        ),
      ],
    }),
    new Paragraph({ spacing: { before: 60, after: 0 }, children: [] }),
    calloutBox([
      bodyRun('Povinný krížový odkaz (bez uvedenia súm): ', {
        bold: true,
        size: 18,
        color: COLOR_BRONZE,
      }),
      bodyRun(
        '„Zložená Kúpna cena bude Notárom rozdelená a vyplatená priamo oprávneným príjemcom v súlade s neodvolateľným príkazom Objednávateľa obsiahnutým v Notárskej zápisnici č. 2 spísanej v ten istý deň alebo pred podpisom tejto zápisnice pod sp. zn. N .../2026.“',
        { italics: true, size: 18, color: COLOR_BODY }
      ),
    ]),
    new Paragraph({
      alignment: AlignmentType.BOTH,
      spacing: { before: 120, after: 100, line: 295 },
      children: [
        bodyRun('Utajenie výšky Odmeny pred Kupujúcim: ', { bold: true, color: COLOR_INK }),
        bodyRun(
          'Prvá zápisnica neuvádza Cenu Objednávateľa, výšku Odmeny ani pomer jej prípadného delenia. Druhá zápisnica je viazaná zákonnou mlčanlivosťou Notára (§ 39 Notárskeho poriadku) a Kupujúcemu sa jej obsah ani rovnopis nevydávajú.'
        ),
      ],
    }),
    sectionHeading(
      'Zápisnica č. 2 — Rozdelenie ceny a Odmena (Poskytovateľ ↔ Objednávateľ)',
      COLOR_LAPIS
    ),
    new Paragraph({
      alignment: AlignmentType.BOTH,
      spacing: { before: 0, after: 90, line: 295 },
      children: [
        bodyRun('Odkaz na Zápisnicu č. 1: ', { bold: true, color: COLOR_INK }),
        bodyRun(
          `priamo identifikuje zloženú ${isDeferred ? 'konečnú ' : ''}Kúpnu cenu u toho istého Notára${
            isDeferred ? ' (potvrdenú v Cenovom odporúčaní podľa Čl. III ods. 3.2 Zmluvy)' : ''
          }.`
        ),
      ],
    }),
    new Paragraph({
      alignment: AlignmentType.BOTH,
      spacing: { before: 0, after: 90, line: 295 },
      children: [
        bodyRun('Prvá výplata (Objednávateľ): ', { bold: true, color: COLOR_INK }),
        bodyRun(`${formatEUR(calc.clientNetReceipt)} na účet `),
        monoRun(data.client.iban, { size: 16, color: COLOR_INK }),
        bodyRun('.'),
      ],
    }),
    new Paragraph({
      alignment: AlignmentType.BOTH,
      spacing: { before: 0, after: 90, line: 295 },
      children: [
        bodyRun(
          `Druhá výplata (pôvodný Poskytovateľ — ${isDeferred ? 'zvyšný rozdiel cien' : 'Odmena'}): `,
          { bold: true, color: COLOR_LAPIS }
        ),
        bodyRun(
          isDeferred && !data.includeModelExamples
            ? data.includeCoProviderOption
              ? `${calc.primaryProviderSharePercent} % zo zvyšného rozdielu nad Cenu Objednávateľa na účet `
              : 'celý zvyšný rozdiel nad Cenu Objednávateľa na účet '
            : `${formatEUR(data.includeCoProviderOption ? calc.primaryProviderShareAmount : calc.providerTotalInvoice)}${
                data.includeCoProviderOption
                  ? ` (${calc.primaryProviderSharePercent} % z celkovej Odmeny ${formatEUR(calc.providerTotalInvoice)})`
                  : ''
              } na účet `
        ),
        monoRun(data.provider.iban, { size: 16, color: COLOR_INK }),
        bodyRun('.'),
      ],
    })
  );

  if (data.includeCoProviderOption) {
    bodyChildren.push(
      new Paragraph({
        alignment: AlignmentType.BOTH,
        spacing: { before: 0, after: 90, line: 295 },
        children: [
          bodyRun(`Tretia výplata (ďalší Poskytovateľ — ${data.coProviderName}): `, {
            bold: true,
            color: COLOR_INK,
          }),
          bodyRun(
            isDeferred && !data.includeModelExamples
              ? `${data.coProviderSharePercent} % z celkovej Odmeny na účet `
              : `${formatEUR(calc.coProviderShareAmount)} (${data.coProviderSharePercent} % z Odmeny) na účet `
          ),
          monoRun(data.coProviderIban, { size: 16, color: COLOR_INK }),
          bodyRun('. Pristúpi k 2. zápisnici a vystaví samostatnú faktúru.'),
        ],
      })
    );
  }

  bodyChildren.push(
    new Paragraph({
      alignment: AlignmentType.BOTH,
      spacing: { before: 0, after: 90, line: 295 },
      children: [
        bodyRun('Neodvolateľnosť: ', { bold: true, color: COLOR_INK }),
        bodyRun(
          `pokyn nemožno jednostranne zmeniť ani odvolať bez úradne osvedčeného písomného súhlasu pôvodného Poskytovateľa. Lehota na výplatu: do ${data.escrowReleaseDays} pracovných dní.`
        ),
      ],
    }),
    new Paragraph({
      alignment: AlignmentType.BOTH,
      spacing: { before: 0, after: 90, line: 295 },
      children: [
        bodyRun('Poradie podpisu: ', { bold: true, color: COLOR_INK }),
        bodyRun(
          'Zápisnica č. 2 sa podpisuje najneskôr v ten istý deň ako Zápisnica č. 1, alebo ešte pred podpisom Hlavnej zmluvy a Zápisnice č. 1. Objednávateľ nesmie podpísať Hlavnú zmluvu ani Zápisnicu č. 1 skôr, než je podpísaná Zápisnica č. 2.'
        ),
      ],
    }),
    new Paragraph({
      alignment: AlignmentType.BOTH,
      spacing: { before: 0, after: 90, line: 295 },
      children: [
        bodyRun('Úhrada poplatkov notára: ', { bold: true, color: COLOR_INK }),
        bodyRun(`${getNotaryFeePayerLabel(data.notaryFeePaidBy)}.`),
      ],
    }),
    new Paragraph({
      alignment: AlignmentType.BOTH,
      spacing: { before: 0, after: 0, line: 295 },
      children: [
        bodyRun('Odporúčané posilnenie (§ 45 Exekučného poriadku): ', {
          bold: true,
          color: COLOR_INK,
        }),
        bodyRun(
          circumventionOn
            ? data.includeModelExamples
              ? `samostatný odsek o súhlase s priamou vykonateľnosťou záväzku na úhradu zmluvnej pokuty (${formatEUR(calc.penaltyAmount)}) v prípade obídenia Poskytovateľa.`
              : `samostatný odsek o súhlase s priamou vykonateľnosťou záväzku na úhradu zmluvnej pokuty podľa Článku VII (${circumventionSummary}) v prípade obídenia Poskytovateľa.`
            : `samostatný odsek o súhlase s priamou vykonateľnosťou záväzku na úhradu dohodnutej Odmeny podľa Článku III.`
        ),
      ],
    })
  );

  // ── Príloha č. 4 (Spotrebiteľ — zákon č. 108/2024 Z. z.) ──────────────────
  if (isConsumerModeActive(data)) {
    bodyChildren.push(
      new Paragraph({ children: [new PageBreak()] }),
      ...annexHeader(
        `Príloha č. 4 k Zmluve č. ${data.contractNumber} · zákon č. 108/2024 Z. z.`,
        'Predzmluvné informácie, poučenie o odstúpení a vzorový formulár'
      ),
      keyValueTable([
        [
          'Obchodník (Poskytovateľ)',
          `${data.provider.name}, ${data.provider.seat}, IČO: ${data.provider.ico}`,
        ],
        ['Spôsob uzatvorenia Zmluvy', getConsumerChannelLabel(data.consumerContractChannel)],
        [
          'Cena a zálohové platby',
          `Odmena = kladný rozdiel medzi Kúpnou cenou a pevnou Cenou Objednávateľa (${formatEUR(calc.clientBasePrice)}). Žiadne zálohy vopred.`,
        ],
        [
          'Trvanie a výpoveď',
          `Doba určitá ${data.contractTermMonths} mesiacov s možnosťou výpovede bez poplatkov (výpovedná lehota 30 dní).`,
        ],
        [
          'Reklamácie a kontakt',
          `${data.notificationEmailProvider} · ${data.provider.phone} (vybavenie najneskôr do 30 dní)`,
        ],
        [
          'Orgán dozoru a ARS',
          'Slovenská obchodná inšpekcia (SOI), Bajkalská 21/A, 827 99 Bratislava (www.soi.sk) · Alternatívne riešenie sporov podľa zákona č. 391/2015 Z. z.',
        ],
      ])
    );

    if (data.consumerContractChannel === 'distance_or_off_premises') {
      bodyChildren.push(
        sectionHeading('Súhlas so začatím poskytovania služieb pred uplynutím 14 dní'),
        calloutBox(
          [
            bodyRun('☐  ', { bold: true, size: 22, color: COLOR_INK }),
            bodyRun(
              `Ako Objednávateľ (spotrebiteľ) výslovne žiadam, aby Poskytovateľ začal poskytovať služby podľa Zmluvy č. ${data.contractNumber} pred uplynutím 14-dňovej lehoty na odstúpenie od Zmluvy, a beriem na vedomie, že po úplnom poskytnutí služby strácam právo na odstúpenie od Zmluvy (§ 19 ods. 1 písm. a) zákona č. 108/2024 Z. z.).`,
              { size: 18, color: COLOR_BODY }
            ),
          ],
          { fill: COLOR_PAPER }
        ),
        ...signatureTable(
          data.placeOfSigning,
          data.dateOfSigning,
          getClientSignerText(data),
          data.provider.representative,
          false
        ),
        sectionHeading('Vzorový formulár na odstúpenie od zmluvy', COLOR_LAPIS),
        new Table({
          width: { size: 100, type: WidthType.PERCENTAGE },
          layout: TableLayoutType.FIXED,
          rows: [
            new TableRow({
              cantSplit: true,
              children: [
                new TableCell({
                  width: { size: 100, type: WidthType.PERCENTAGE },
                  margins: { top: 180, bottom: 180, left: 220, right: 220 },
                  shading: {
                    type: ShadingType.CLEAR,
                    fill: COLOR_LIMESTONE,
                    color: 'auto',
                  },
                  borders: {
                    top: THIN_BORDER,
                    bottom: THIN_BORDER,
                    left: THIN_BORDER,
                    right: THIN_BORDER,
                  },
                  children: [
                    new Paragraph({
                      spacing: { before: 0, after: 90, line: 280 },
                      children: [
                        bodyRun('Komu: ', { bold: true, color: COLOR_INK }),
                        bodyRun(
                          `${data.provider.name}, ${data.provider.seat}, e-mail: ${data.notificationEmailProvider}`,
                          { size: 18, color: COLOR_BODY }
                        ),
                      ],
                    }),
                    new Paragraph({
                      alignment: AlignmentType.BOTH,
                      spacing: { before: 0, after: 110, line: 290 },
                      children: [
                        bodyRun(
                          `Týmto oznamujem, že odstupujem od Zmluvy o obchodnej a akvizičnej spolupráci č. ${data.contractNumber} uzatvorenej dňa ${data.dateOfSigning}.`,
                          { size: 18, color: COLOR_BODY }
                        ),
                      ],
                    }),
                    new Paragraph({
                      spacing: { before: 0, after: 50 },
                      children: [
                        bodyRun('Meno a priezvisko spotrebiteľa: ', { bold: true, size: 18, color: COLOR_INK }),
                        bodyRun(data.client.name, { size: 18, color: COLOR_BODY }),
                      ],
                    }),
                    new Paragraph({
                      spacing: { before: 0, after: 200 },
                      children: [
                        bodyRun('Adresa trvalého pobytu: ', { bold: true, size: 18, color: COLOR_INK }),
                        bodyRun(data.client.seat, { size: 18, color: COLOR_BODY }),
                      ],
                    }),
                    new Table({
                      width: { size: 100, type: WidthType.PERCENTAGE },
                      layout: TableLayoutType.FIXED,
                      rows: [
                        new TableRow({
                          cantSplit: true,
                          children: [
                            new TableCell({
                              width: { size: 36, type: WidthType.PERCENTAGE },
                              borders: {
                                top: NO_BORDER,
                                bottom: NO_BORDER,
                                left: NO_BORDER,
                                right: NO_BORDER,
                              },
                              children: [
                                new Paragraph({
                                  alignment: AlignmentType.CENTER,
                                  spacing: { before: 120, after: 0 },
                                  border: {
                                    top: {
                                      style: BorderStyle.SINGLE,
                                      size: 4,
                                      color: COLOR_INK,
                                      space: 4,
                                    },
                                  },
                                  children: [bodyRun('Dátum', { size: 16, color: COLOR_MUTED })],
                                }),
                              ],
                            }),
                            spacerCell(12),
                            new TableCell({
                              width: { size: 52, type: WidthType.PERCENTAGE },
                              borders: {
                                top: NO_BORDER,
                                bottom: NO_BORDER,
                                left: NO_BORDER,
                                right: NO_BORDER,
                              },
                              children: [
                                new Paragraph({
                                  alignment: AlignmentType.CENTER,
                                  spacing: { before: 120, after: 0 },
                                  border: {
                                    top: {
                                      style: BorderStyle.SINGLE,
                                      size: 4,
                                      color: COLOR_INK,
                                      space: 4,
                                    },
                                  },
                                  children: [
                                    bodyRun('Podpis spotrebiteľa (pri listinnej forme)', {
                                      size: 16,
                                      color: COLOR_MUTED,
                                    }),
                                  ],
                                }),
                              ],
                            }),
                          ],
                        }),
                      ],
                    }),
                  ],
                }),
              ],
            }),
          ],
        })
      );
    }
  }

  const runningFooter = new Footer({
    children: [
      new Paragraph({
        alignment: AlignmentType.CENTER,
        border: {
          top: {
            style: BorderStyle.SINGLE,
            size: 4,
            color: COLOR_BORDER_LIGHT,
            space: 6,
          },
        },
        children: [
          bodyRun('Strana ', { size: 15, color: COLOR_SOFT_MUTED }),
          new TextRun({
            children: [PageNumber.CURRENT],
            font: FONT_BODY,
            size: 15,
            color: COLOR_SOFT_MUTED,
          }),
          bodyRun(' z ', { size: 15, color: COLOR_SOFT_MUTED }),
          new TextRun({
            children: [PageNumber.TOTAL_PAGES],
            font: FONT_BODY,
            size: 15,
            color: COLOR_SOFT_MUTED,
          }),
        ],
      }),
    ],
  });

  const doc = new Document({
    creator: 'AkvizíciaLex',
    title: `Zmluva o obchodnej a akvizičnej spolupráci ${data.contractNumber}`,
    description:
      'Návrh nepomenovanej zmluvy o obchodnej a akvizičnej spolupráci podľa § 269 ods. 2 Obchodného zákonníka SR vrátane príloh.',
    theme: {
      name: 'AkvizíciaLex Editorial',
      fonts: {
        headings: FONT_DISPLAY,
        body: FONT_BODY,
      },
    },
    styles: {
      default: {
        document: {
          run: {
            font: FONT_BODY,
            size: 19,
            color: COLOR_BODY,
          },
        },
      },
    },
    sections: [
      {
        properties: {
          titlePage: true, // clean first page without running header
          page: {
            size: {
              width: 11906, // A4 width in twips
              height: 16838, // A4 height in twips
            },
            margin: {
              top: 1080, // ~19mm
              bottom: 1080,
              left: 1134, // 20mm
              right: 1134,
              header: 520,
              footer: 520,
            },
          },
        },
        headers: {
          first: new Header({
            children: [new Paragraph({ children: [] })],
          }),
          default: new Header({
            children: [
              new Paragraph({
                alignment: AlignmentType.RIGHT,
                border: {
                  bottom: {
                    style: BorderStyle.SINGLE,
                    size: 4,
                    color: COLOR_BORDER_LIGHT,
                    space: 5,
                  },
                },
                children: [
                  bodyRun(
                    `Zmluva o obchodnej a akvizičnej spolupráci · č. ${data.contractNumber}`,
                    { size: 15, color: COLOR_SOFT_MUTED, italics: true }
                  ),
                ],
              }),
            ],
          }),
        },
        footers: {
          first: runningFooter,
          default: runningFooter,
        },
        children: bodyChildren,
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `Zmluva-obchodna-spolupraca-${data.contractNumber.replace(/\//g, '-')}.docx`;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
