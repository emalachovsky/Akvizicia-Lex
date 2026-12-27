import { useState } from 'react';
import type { ContractData, EscrowCalculation } from '../types/contract';
import {
  formatCircumventionPenaltySummary,
  formatEUR,
  getClientEntityLabel,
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
import { Copy, Check } from 'lucide-react';

interface AnnexesViewProps {
  data: ContractData;
  calc: EscrowCalculation;
  onChange: (next: ContractData) => void;
  onNotify: (message: string) => void;
}

type AnnexTab = 'priloha1' | 'priloha2' | 'priloha3' | 'priloha4' | 'email';

export function AnnexesView({ data, calc, onChange, onNotify }: AnnexesViewProps) {
  const [activeTab, setActiveTab] = useState<AnnexTab>('priloha1');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const isConsumer = isConsumerModeActive(data);
  const effectiveTab: AnnexTab =
    activeTab === 'priloha4' && !isConsumer ? 'priloha1' : activeTab;

  const updateField = <K extends keyof ContractData>(
    key: K,
    value: ContractData[K]
  ) => {
    onChange({ ...data, [key]: value });
  };

  const isDeferred = data.pricingMode === 'deferred_recommendation';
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

  const emailSubject = `Oznámenie a registrácia potenciálneho Kupujúceho — ${data.sampleRegistrationId} (k Zmluve č. ${data.contractNumber})`;
  const emailBody = `Vážený Objednávateľ,

v súlade s Článkom IV ods. 4.1 Zmluvy o obchodnej a akvizičnej spolupráci č. ${data.contractNumber} zo dňa ${data.dateOfSigning} Vám týmto riadne oznamujem a registrujem identifikačné údaje potenciálneho Kupujúceho pre Predmet prevodu špecifikovaný v Prílohe č. 1 Zmluvy:

• Evidenčné číslo registrácie: ${data.sampleRegistrationId}
• Dátum oznámenia (Okamih registrácie): ${data.sampleRegistrationDate}
• Obchodné meno / Meno Kupujúceho: ${data.sampleBuyerName}
• IČO / identifikátor: ${data.sampleBuyerIco}
• Kontaktná osoba: ${data.sampleBuyerContactPerson}
• E-mail: ${data.sampleBuyerEmail}
• Telefón: ${data.sampleBuyerPhone}
• Kúpna cena: ${isDeferred ? 'bude odporúčaná Poskytovateľom v Cenovom odporúčaní pred uzatvorením Kúpnej zmluvy (Článok III ods. 3.2)' : formatEUR(data.sampleBuyerOfferPrice)}

V prílohe tohto e-mailu Vám prikladám vyplnený Evidenčný list Kupujúceho (Príloha č. 2 Zmluvy).

Zároveň pripomínam, že v zmysle Článku IV ods. 4.3 Zmluvy, pokiaľ máte za to, že ste s uvedeným Kupujúcim viedli preukázateľné aktívne obchodné rokovania ohľadne toho istého Predmetu prevodu ešte pred odoslaním tohto e-mailu, ste oprávnený uplatniť písomnú námietku podloženú dôkazmi do ${data.priorContactProofDays} pracovných dní od doručenia tohto oznámenia.

Na uvedeného Kupujúceho a jeho prepojené osoby (§ 66a OBZ, §§ 116–117 OZ, rovnaký KÚV) sa v plnom rozsahu vzťahuje ${
    data.includeStrictNonCompete
      ? 'prísna konkurenčná doložka, zákaz obchádzania'
      : 'zákaz obchádzania a ochrana pred priamym obchodom'
  } (Článok VI)${
    circumventionOn
      ? ' a zmluvná pokuta pre prípad priameho uzatvorenia obchodu mimo notárskej úschovy (Článok VII Zmluvy)'
      : anyPenalty
        ? ' a dohodnuté zmluvné pokuty (Článok VII Zmluvy)'
        : ' vrátane nároku na dohodnutú Odmenu pri obídení (Článok VII Zmluvy)'
  }.

S pozdravom

${data.provider.representative}
${data.provider.name}
E-mail: ${data.notificationEmailProvider}
Tel.: ${data.provider.phone}`;

  const priceRecSubject = `Cenové odporúčanie konečnej Kúpnej ceny — ${data.sampleRegistrationId} (k Zmluve č. ${data.contractNumber})`;
  const priceRecBody = `Vážený Objednávateľ,

v nadväznosti na registráciu Kupujúceho (${data.sampleBuyerName}, ev. č. ${data.sampleRegistrationId}) a podľa Článku III ods. 3.2 Zmluvy o obchodnej a akvizičnej spolupráci č. ${data.contractNumber} Vám týmto pred uzatvorením Kúpnej zmluvy a notárskych zápisníc zasielam finálne Cenové odporúčanie:

• Pevná Cena Objednávateľa (bez DPH, Príloha č. 1): ${formatEUR(calc.clientNetReceipt)}
• Odporúčaná konečná Kúpna cena (pre Kupujúceho do 1. zápisnice): ${formatEUR(calc.buyerTotalPayment)}
• Výsledná Odmena Poskytovateľa (rozdiel cien do 2. zápisnice): ${formatEUR(calc.providerTotalInvoice)}${
    data.simplifyVatInContract
      ? '\n  (DPH pri predaji sa rieši priamo v Kúpnej zmluve a u notára)'
      : `\n  (základ dane bez DPH: ${formatEUR(calc.providerNetRevenue)}, DPH ${data.vatRate} %: ${formatEUR(calc.providerVatAmount)})`
  }${
    data.includeCoProviderOption
      ? `\n\nV zmysle Článku V ods. 5.3 Zmluvy bude Odmena v Druhej notárskej zápisnici rozdelená nasledovne:\n• Pôvodný Poskytovateľ (${data.provider.name}, ${calc.primaryProviderSharePercent} %): ${formatEUR(calc.primaryProviderShareAmount)} — IBAN: ${data.provider.iban}\n• Ďalší Poskytovateľ (${data.coProviderName}, IČO: ${data.coProviderIco}, ${data.coProviderSharePercent} %): ${formatEUR(calc.coProviderShareAmount)} — IBAN: ${data.coProviderIban}\nKaždý Poskytovateľ vystaví samostatnú faktúru na svoj podiel.`
      : ''
  }

Prosím o písomné potvrdenie súhlasu s odporúčanou konečnou Kúpnou cenou, aby sme mohli odoslať finálne podklady ${
    data.notaryAnnouncedLater
      ? 'notárovi (ktorý bude určený a oznámený pred podpisom Kúpnej zmluvy)'
      : `notárovi (${data.notaryName})`
  } na vyhotovenie oboch synchronizovaných notárskych zápisníc.

S pozdravom

${data.provider.representative}
${data.provider.name}
E-mail: ${data.notificationEmailProvider}
Tel.: ${data.provider.phone}`;

  const copyText = async (id: string, text: string, msg: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      onNotify(msg);
      window.setTimeout(() => setCopiedId(null), 2000);
    } catch {
      onNotify('Nepodarilo sa kopírovať text do schránky.');
    }
  };

  const inputClass =
    'w-full rounded-md border border-[#D4CCC0] bg-white px-3 py-2 text-[13px] text-[#1C1917] focus:border-[#1E3A5F] focus:outline-none focus:ring-1 focus:ring-[#1E3A5F]';

  return (
    <div className="mx-auto max-w-[1160px] px-6 py-10 lg:px-10 print-only-full">
      <div className="no-print mb-8 border-b border-[#DFD9CE] pb-6">
        <div className="text-[12px] font-medium text-[#57534E]">
          Neoddeliteľné súčasti a prevádzková dokumentácia
        </div>
        <h1 className="font-display mt-1 text-4xl font-semibold text-[#1C1917]">
          Prílohy k zmluve a registračný e-mail
        </h1>
        <p className="mt-2 max-w-2xl text-[14.5px] leading-[1.6] text-[#57534E]">
          Vyplňte údaje o konkrétnom predmete alebo záujemcovi a rovno vytlačte, uložte do
          PDF alebo skopírujte registračný e-mail s právne čistým odkazom na Články IV, VI a
          VII zmluvy.
        </p>

        {/* Interactive segmented control */}
        <div className="mt-6 inline-flex flex-wrap gap-1 rounded-md bg-[#EAE4DA] p-1">
          {(
            [
              { id: 'priloha1', label: 'Príloha č. 1 — Cenový list' },
              { id: 'priloha2', label: 'Príloha č. 2 — Evidencia Kupujúceho' },
              { id: 'priloha3', label: 'Príloha č. 3 — 2 notárske zápisnice' },
              ...(isConsumer
                ? [{ id: 'priloha4' as const, label: 'Príloha č. 4 — Spotrebiteľ' }]
                : []),
              { id: 'email', label: 'Vzor e-mailu' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`cursor-pointer whitespace-nowrap rounded px-3.5 py-2 text-[13px] font-medium transition-colors ${
                effectiveTab === tab.id
                  ? 'bg-white text-[#1E3A5F] shadow-sm'
                  : 'text-[#57534E] hover:text-[#1C1917]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Priloha 1 */}
      {effectiveTab === 'priloha1' && (
        <article className="legal-sheet rounded-lg border border-[#DFD9CE] px-7 py-10 sm:px-12 print-only-full">
          <header className="border-b border-[#1C1917] pb-5">
            <div className="text-[11px] font-medium tracking-[0.12em] text-[#57534E]">
              Príloha č. 1 k Zmluve č. {data.contractNumber}
            </div>
            <h2 className="font-display mt-2 text-3xl font-semibold text-[#1C1917]">
              Špecifikácia Predmetu prevodu a cenový list
            </h2>
          </header>

          <dl className="mt-6 divide-y divide-[#DFD9CE] border-b border-[#DFD9CE] text-[14px]">
            <div className="grid grid-cols-1 gap-2 py-3.5 sm:grid-cols-3">
              <dt className="font-medium text-[#57534E]">Kategória transakcie</dt>
              <dd className="sm:col-span-2 text-[#1C1917]">
                {TRANSACTION_CATEGORY_LABELS[data.transactionCategory]}
              </dd>
            </div>
            <div className="grid grid-cols-1 gap-2 py-3.5 sm:grid-cols-3">
              <dt className="font-medium text-[#57534E]">Objednávateľ / DPH</dt>
              <dd className="sm:col-span-2 text-[#1C1917]">
                {getClientEntityLabel(data.clientEntityType)} ·{' '}
                {getClientVatStatusLabel(data)}
              </dd>
            </div>
            <div className="grid grid-cols-1 gap-2 py-3.5 sm:grid-cols-3">
              <dt className="font-medium text-[#57534E]">Presný opis Predmetu prevodu</dt>
              <dd className="sm:col-span-2 leading-[1.6] text-[#1C1917]">
                {data.transactionSubject}
              </dd>
            </div>
            <div className="grid grid-cols-1 gap-2 py-3.5 sm:grid-cols-3">
              <dt className="font-medium text-[#57534E]">
                Spôsob určenia Kúpnej ceny
              </dt>
              <dd className="sm:col-span-2 text-[#1C1917]">
                {getPricingModeLabel(data.pricingMode)}
                {isDeferred && (
                  <span className="block mt-1 text-[12.5px] text-[#57534E]">
                    Odporúčanie bude zaslané najmenej {data.priceRecommendationNoticeDays} dní
                    pred podpisom Hlavnej zmluvy a notárskych zápisníc (Článok III ods. 3.2).
                  </span>
                )}
              </dd>
            </div>
            <div className="grid grid-cols-1 gap-2 py-3.5 sm:grid-cols-3">
              <dt className="font-medium text-[#57534E]">
                Pevná Cena Objednávateľa (bez DPH)
              </dt>
              <dd className="sm:col-span-2 font-legal-mono font-semibold text-[#1C1917]">
                {formatEUR(calc.clientBasePrice)}
              </dd>
            </div>
            <div className="grid grid-cols-1 gap-2 py-3.5 sm:grid-cols-3">
              <dt className="font-medium text-[#57534E]">
                {isDeferred
                  ? data.includeModelExamples
                    ? 'Modelová Kúpna cena (ilustratívna)'
                    : 'Konečná Kúpna cena'
                  : 'Ponúkaná Kúpna cena (Kupujúci)'}
              </dt>
              <dd className="sm:col-span-2 text-[#1C1917]">
                {isDeferred && !data.includeModelExamples ? (
                  <span>Bude odporúčaná Poskytovateľom pred uzatvorením Kúpnej zmluvy (Čl. III ods. 3.2)</span>
                ) : (
                  <>
                    <span className="font-legal-mono font-semibold">
                      {formatEUR(calc.buyerTotalPayment)}
                    </span>
                    {isDeferred && (
                      <span className="ml-2 font-sans text-[12px] font-normal text-[#57534E]">
                        (konečná sa určí až pred Kúpnou zmluvou)
                      </span>
                    )}
                  </>
                )}
              </dd>
            </div>
            <div className="grid grid-cols-1 gap-2 py-3.5 sm:grid-cols-3">
              <dt className="font-medium text-[#57534E]">DPH</dt>
              <dd className="sm:col-span-2 text-[#1C1917]">
                {data.simplifyVatInContract
                  ? 'Rieši sa v Kúpnej zmluve a u notára (Cena Objednávateľa je vždy bez DPH)'
                  : getVatRegimeLabel(data.vatRegime, data.vatRate)}
              </dd>
            </div>
            <div className="grid grid-cols-1 gap-2 py-3.5 sm:grid-cols-3">
              <dt className="font-medium text-[#57534E]">
                {isDeferred
                  ? data.includeModelExamples
                    ? 'Modelová Odmena (podľa vzorca)'
                    : 'Odmena Poskytovateľa (vzorec)'
                  : 'Odmena Poskytovateľa (výpočet)'}
              </dt>
              <dd className="sm:col-span-2 space-y-1">
                {isDeferred && !data.includeModelExamples ? (
                  <div className="text-[14px] font-semibold text-[#1E3A5F]">
                    Konečná Kúpna cena − Cena Objednávateľa (Čl. III ods. 3.3)
                  </div>
                ) : (
                  <>
                    <div className="font-legal-mono text-[15px] font-semibold text-[#1E3A5F]">
                      {formatEUR(calc.providerTotalInvoice)} (na výplatu z notárskej úschovy)
                    </div>
                    {!data.simplifyVatInContract && (
                      <div className="text-[12.5px] text-[#57534E] font-legal-mono">
                        Základ dane (netto): {formatEUR(calc.providerNetRevenue)} · DPH ({data.vatRate} %):{' '}
                        {formatEUR(calc.providerVatAmount)}
                      </div>
                    )}
                  </>
                )}
              </dd>
            </div>
            <div className="grid grid-cols-1 gap-2 py-3.5 sm:grid-cols-3">
              <dt className="font-medium text-[#57534E]">Dohodnutý Notársky úrad</dt>
              <dd className="sm:col-span-2 text-[#1C1917]">{getNotaryLabel(data)}</dd>
            </div>
            <div className="grid grid-cols-1 gap-2 py-3.5 sm:grid-cols-3">
              <dt className="font-medium text-[#57534E]">Úhrada poplatkov notára</dt>
              <dd className="sm:col-span-2 text-[#1C1917]">
                {getNotaryFeePayerLabel(data.notaryFeePaidBy)}
              </dd>
            </div>
            <div className="grid grid-cols-1 gap-2 py-3.5 sm:grid-cols-3">
              <dt className="font-medium text-[#78350F]">
                {anyPenalty
                  ? 'Ochrana a zmluvné pokuty'
                  : 'Ochranné obdobie'}
              </dt>
              <dd className="sm:col-span-2 text-[#1C1917] space-y-1">
                <div>
                  Ochranné obdobie: <strong>{data.protectionMonths} mes.</strong>
                  {data.includeStrictNonCompete && (
                    <>
                      {' '}
                      · Konkurenčná doložka: <strong>{data.nonCompeteMonths} mes.</strong>
                    </>
                  )}
                </div>
                {circumventionOn && (
                  <div>
                    Pokuta za priame obídenie:{' '}
                    {data.includeModelExamples ? (
                      <>
                        <strong className="font-legal-mono text-[#78350F]">
                          {formatEUR(calc.penaltyAmount)}
                        </strong>{' '}
                        <span className="text-[#57534E]">
                          ({circumventionTierCount > 1 ? 'max: ' : ''}
                          {circumventionSummary})
                        </span>
                      </>
                    ) : (
                      <strong className="text-[#78350F]">
                        {circumventionTierCount > 1
                          ? `max (${circumventionSummary})`
                          : circumventionSummary}
                      </strong>
                    )}
                  </div>
                )}
                {nonCompetePenaltyOn && (
                  <div>
                    Pokuta za konkurenčnú doložku:{' '}
                    <strong className="font-legal-mono text-[#78350F]">
                      {formatEUR(data.nonCompetePenaltyEUR)}
                    </strong>
                  </div>
                )}
                {confidentialityPenaltyOn && (
                  <div>
                    Pokuta za porušenie mlčanlivosti:{' '}
                    <strong className="font-legal-mono text-[#78350F]">
                      {formatEUR(data.confidentialityPenaltyEUR)}
                    </strong>
                  </div>
                )}
              </dd>
            </div>
          </dl>

          <div className="mt-14 grid grid-cols-1 gap-10 sm:grid-cols-2 print-avoid-break">
            <div className="text-center">
              <div className="mx-auto mb-2 w-56 border-b border-[#1C1917]" />
              <div className="text-[13px] font-semibold text-[#1C1917]">Objednávateľ</div>
            </div>
            <div className="text-center">
              <div className="mx-auto mb-2 w-56 border-b border-[#1C1917]" />
              <div className="text-[13px] font-semibold text-[#1C1917]">Poskytovateľ</div>
            </div>
          </div>
        </article>
      )}

      {/* Priloha 2 — Editable Buyer Registration Sheet */}
      {effectiveTab === 'priloha2' && (
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-[320px_minmax(0,1fr)] items-start print-only-full">
          <aside className="no-print rounded-lg border border-[#DFD9CE] bg-[#F2EEE7]/70 p-4 space-y-3">
            <div className="text-[13px] font-semibold text-[#1C1917]">
              Údaje oznámeného Kupujúceho
            </div>
            <div>
              <label className="mb-1 block text-[12px] text-[#57534E]">Evidenčné číslo</label>
              <input
                type="text"
                value={data.sampleRegistrationId}
                onChange={(e) => updateField('sampleRegistrationId', e.target.value)}
                className={inputClass}
              />
            </div>
            <div>
              <label className="mb-1 block text-[12px] text-[#57534E]">Dátum registrácie</label>
              <input
                type="text"
                value={data.sampleRegistrationDate}
                onChange={(e) => updateField('sampleRegistrationDate', e.target.value)}
                className={inputClass}
              />
            </div>
            <div>
              <label className="mb-1 block text-[12px] text-[#57534E]">Obchodné meno / Meno</label>
              <input
                type="text"
                value={data.sampleBuyerName}
                onChange={(e) => updateField('sampleBuyerName', e.target.value)}
                className={inputClass}
              />
            </div>
            <div>
              <label className="mb-1 block text-[12px] text-[#57534E]">IČO / dátum narodenia</label>
              <input
                type="text"
                value={data.sampleBuyerIco}
                onChange={(e) => updateField('sampleBuyerIco', e.target.value)}
                className={inputClass}
              />
            </div>
            <div>
              <label className="mb-1 block text-[12px] text-[#57534E]">Kontaktná osoba</label>
              <input
                type="text"
                value={data.sampleBuyerContactPerson}
                onChange={(e) => updateField('sampleBuyerContactPerson', e.target.value)}
                className={inputClass}
              />
            </div>
            <div>
              <label className="mb-1 block text-[12px] text-[#57534E]">E-mail Kupujúceho</label>
              <input
                type="email"
                value={data.sampleBuyerEmail}
                onChange={(e) => updateField('sampleBuyerEmail', e.target.value)}
                className={inputClass}
              />
            </div>
            <div>
              <label className="mb-1 block text-[12px] text-[#57534E]">Telefón</label>
              <input
                type="text"
                value={data.sampleBuyerPhone}
                onChange={(e) => updateField('sampleBuyerPhone', e.target.value)}
                className={inputClass}
              />
            </div>
            <div>
              <label className="mb-1 block text-[12px] text-[#57534E]">Ponúkaná Kúpna cena (EUR)</label>
              <input
                type="number"
                value={data.sampleBuyerOfferPrice}
                onChange={(e) =>
                  updateField('sampleBuyerOfferPrice', Number(e.target.value) || 0)
                }
                className={`${inputClass} font-legal-mono`}
              />
            </div>
          </aside>

          <article className="legal-sheet rounded-lg border border-[#DFD9CE] px-7 py-10 sm:px-12 print-only-full">
            <header className="border-b border-[#1C1917] pb-5">
              <div className="text-[11px] font-medium tracking-[0.12em] text-[#57534E]">
                Príloha č. 2 k Zmluve č. {data.contractNumber} · Evidenčné číslo {data.sampleRegistrationId}
              </div>
              <h2 className="font-display mt-2 text-3xl font-semibold text-[#1C1917]">
                Evidenčný a registračný list oznámeného Kupujúceho
              </h2>
            </header>

            <p className="mt-5 text-[13.5px] leading-[1.6] text-[#44403C]">
              V súlade s Článkom IV Zmluvy o obchodnej a akvizičnej spolupráci č.{' '}
              <strong>{data.contractNumber}</strong> Poskytovateľ týmto písomne oznamuje a
              registruje nižšie uvedeného potenciálneho Kupujúceho. Dňom odoslania tohto
              listu na určenú e-mailovú adresu Objednávateľa (
              <strong>{data.notificationEmailClient}</strong>) alebo dňom podpisu písomného
              potvrdenia o jeho odovzdaní a prevzatí Objednávateľom nižšie začína plynúť{' '}
              {data.priorContactProofDays}-dňová lehota na prípadné preukázanie skoršieho
              aktívneho kontaktu a ochranné obdobie v trvaní {data.protectionMonths} mesiacov.
            </p>

            <dl className="mt-6 divide-y divide-[#DFD9CE] border-y border-[#DFD9CE] text-[14px]">
              <div className="grid grid-cols-1 gap-2 py-3 sm:grid-cols-3">
                <dt className="font-medium text-[#57534E]">Dátum oznámenia</dt>
                <dd className="sm:col-span-2 font-legal-mono text-[#1C1917]">
                  {data.sampleRegistrationDate}
                </dd>
              </div>
              <div className="grid grid-cols-1 gap-2 py-3 sm:grid-cols-3">
                <dt className="font-medium text-[#57534E]">Identifikácia Kupujúceho</dt>
                <dd className="sm:col-span-2 font-semibold text-[#1C1917]">
                  {data.sampleBuyerName}
                </dd>
              </div>
              <div className="grid grid-cols-1 gap-2 py-3 sm:grid-cols-3">
                <dt className="font-medium text-[#57534E]">IČO / dátum narodenia</dt>
                <dd className="sm:col-span-2 font-legal-mono text-[#1C1917]">
                  {data.sampleBuyerIco}
                </dd>
              </div>
              <div className="grid grid-cols-1 gap-2 py-3 sm:grid-cols-3">
                <dt className="font-medium text-[#57534E]">Kontaktná osoba</dt>
                <dd className="sm:col-span-2 text-[#1C1917]">
                  {data.sampleBuyerContactPerson}
                </dd>
              </div>
              <div className="grid grid-cols-1 gap-2 py-3 sm:grid-cols-3">
                <dt className="font-medium text-[#57534E]">E-mail / Telefón</dt>
                <dd className="sm:col-span-2 text-[#1C1917]">
                  {data.sampleBuyerEmail} · {data.sampleBuyerPhone}
                </dd>
              </div>
              <div className="grid grid-cols-1 gap-2 py-3 sm:grid-cols-3">
                <dt className="font-medium text-[#57534E]">
                  {isDeferred ? 'Konečná Kúpna cena' : 'Komunikovaná Kúpna cena'}
                </dt>
                <dd className="sm:col-span-2 font-legal-mono font-semibold text-[#1E3A5F]">
                  {isDeferred ? (
                    <span className="font-sans text-[13.5px] font-medium text-[#1C1917]">
                      Bude odporúčaná Poskytovateľom pred uzatvorením Kúpnej zmluvy (Čl. III ods. 3.2)
                    </span>
                  ) : (
                    formatEUR(data.sampleBuyerOfferPrice)
                  )}
                </dd>
              </div>
              <div className="grid grid-cols-1 gap-2 py-3 sm:grid-cols-3">
                <dt className="font-medium text-[#57534E]">Predmet prevodu</dt>
                <dd className="sm:col-span-2 text-[#44403C] text-[13.5px]">
                  {data.transactionSubject}
                </dd>
              </div>
            </dl>

            <div className="mt-8 rounded border border-[#78350F]/30 bg-[#FBF9F5] p-4 text-[13px] leading-[1.55] text-[#44403C]">
              <strong className="text-[#78350F]">Upozornenie na ochranu kontaktu:</strong>{' '}
              Zmluvné strany výslovne berú na vedomie, že na uvedeného Kupujúceho a všetky
              jeho prepojené osoby (§ 66a OBZ, §§ 116–117 OZ, zhodný KÚV) sa vzťahuje{' '}
              {data.includeStrictNonCompete
                ? 'prísna konkurenčná doložka a zákaz priameho obchodu'
                : 'zákaz obchádzania a ochrana pred priamym obchodom'}{' '}
              podľa Článku VI Zmluvy.{' '}
              {circumventionOn ? (
                data.includeModelExamples ? (
                  <>
                    Pri obídení Poskytovateľa vzniká nárok na zmluvnú pokutu vo výške{' '}
                    <strong className="font-legal-mono">{formatEUR(calc.penaltyAmount)}</strong>{' '}
                    bez vplyvu na nárok na Odmenu a náhradu škody.
                  </>
                ) : (
                  <>
                    Pri obídení Poskytovateľa vzniká nárok na zmluvnú pokutu podľa Článku VII (
                    {circumventionSummary}) bez vplyvu na nárok na Odmenu a náhradu škody.
                  </>
                )
              ) : anyPenalty ? (
                <>
                  Pri porušení zmluvných povinností sa uplatnia aktívne zmluvné pokuty podľa
                  Článku VII a súčasne zostáva v plnom rozsahu zachovaný nárok na dohodnutú
                  Odmenu a náhradu vzniknutej škody.
                </>
              ) : (
                <>
                  Pri obídení Poskytovateľa zostáva v plnom rozsahu zachovaný nárok na
                  dohodnutú Odmenu a náhradu vzniknutej škody (Článok VII).
                </>
              )}
            </div>

            <div className="mt-10 border-t border-[#DFD9CE] pt-6 print-avoid-break">
              <div className="text-[13px] font-semibold text-[#1C1917]">
                Písomné potvrdenie o odovzdaní a prevzatí Prílohy č. 2 (pri osobnom/písomnom doručení)
              </div>
              <p className="mt-1.5 text-[12.5px] leading-[1.5] text-[#57534E]">
                Objednávateľ svojím podpisom potvrdzuje prevzatie tohto vyplneného Evidenčného
                listu oznámeného Kupujúceho. Podpis zároveň predstavuje Okamih registrácie
                podľa Článku IV ods. 4.2 Zmluvy.
              </p>
              <div className="mt-4 text-[12.5px] text-[#57534E]">
                V {data.placeOfSigning}, dňa{' '}
                <span className="font-legal-mono text-[#1C1917]">
                  {data.sampleRegistrationDate}
                </span>
              </div>
              <div className="mt-12 grid grid-cols-1 gap-10 sm:grid-cols-2">
                <div className="text-center">
                  <div className="mx-auto mb-2 w-56 border-b border-[#1C1917]" />
                  <div className="text-[13px] font-semibold text-[#1C1917]">
                    Prevzal (Objednávateľ)
                  </div>
                </div>
                <div className="text-center">
                  <div className="mx-auto mb-2 w-56 border-b border-[#1C1917]" />
                  <div className="text-[13px] font-semibold text-[#1C1917]">
                    Odovzdal (Poskytovateľ)
                  </div>
                </div>
              </div>
            </div>
          </article>
        </div>
      )}

      {/* Priloha 3 — Dual Notary Deeds Blueprint */}
      {effectiveTab === 'priloha3' && (
        <article className="legal-sheet rounded-lg border border-[#DFD9CE] px-7 py-10 sm:px-12 print-only-full">
          <header className="border-b border-[#1C1917] pb-5">
            <div className="text-[11px] font-medium tracking-[0.12em] text-[#57534E]">
              Príloha č. 3 k Zmluve č. {data.contractNumber}
            </div>
            <h2 className="font-display mt-2 text-3xl font-semibold text-[#1C1917]">
              Rámcové podmienky dvoch notárskych zápisníc
            </h2>
            <p className="mt-2 text-[13.5px] text-[#57534E]">
              Zadanie pre notársky úrad: {getNotaryLabel(data)} (podľa § 70 a nasl. zákona
              č. 323/1992 Zb. Notársky poriadok)
            </p>
          </header>

          <div className="mt-8 grid grid-cols-1 gap-8 md:grid-cols-2">
            <section className="rounded-md border border-[#DFD9CE] bg-[#FBF9F5] p-6">
              <div className="text-[11px] font-semibold tracking-wide text-[#57534E]">
                Zápisnica č. 1 — Hlavný prevod
              </div>
              <h3 className="font-display mt-1 text-2xl font-semibold text-[#1C1917]">
                Kupujúci ↔ Objednávateľ
              </h3>
              <ul className="mt-4 space-y-2.5 text-[13.5px] leading-[1.6] text-[#44403C]">
                <li>
                  <strong>Zložená suma:</strong>{' '}
                  {isDeferred && !data.includeModelExamples ? (
                    'celá konečná Kúpna cena (podľa Hlavnej zmluvy) zložená Kupujúcim na osobitný notársky účet.'
                  ) : (
                    <>
                      celá Kúpna cena{' '}
                      <span className="font-legal-mono font-semibold text-[#1C1917]">
                        {formatEUR(calc.buyerTotalPayment)}
                      </span>{' '}
                      zložená Kupujúcim na osobitný notársky účet.
                    </>
                  )}
                </li>
                <li>
                  <strong>Odkladacie podmienky uvoľnenia:</strong> predloženie právoplatného
                  rozhodnutia o povolení vkladu do katastra nehnuteľností (alebo zápisu
                  zmeny spoločníka v OR SR) bez ťarchy.
                </li>
                <li>
                  <strong>Povinný krížový odkaz (bez uvedenia súm):</strong> „Zložená Kúpna
                  cena bude Notárom rozdelená a vyplatená priamo oprávneným príjemcom v
                  súlade s neodvolateľným príkazom Objednávateľa obsiahnutým v Notárskej
                  zápisnici č. 2 spísanej v ten istý deň alebo pred podpisom tejto zápisnice pod sp. zn. N .../2026.“
                </li>
                <li>
                  <strong>Ochrana obchodného tajomstva:</strong> Prvá zápisnica neuvádza
                  Cenu Objednávateľa, výšku Odmeny ani pomer rozdelenia. Druhá zápisnica
                  podlieha mlčanlivosti notára (§ 39 Notárskeho poriadku) a Kupujúcemu sa
                  jej rovnopis nevydáva.
                </li>
                <li>
                  <strong>Vrátenie peňazí:</strong> ak sa podmienka nesplní do dohodnutého
                  termínu bez viny Objednávateľa, celá suma sa vracia Kupujúcemu.
                </li>
                {data.notaryFeePaidBy === 'buyer_first_provider_second' && (
                  <li>
                    <strong>Poplatok za 1. zápisnicu:</strong> hradí Kupujúci.
                  </li>
                )}
              </ul>
            </section>

            <section className="rounded-md border border-[#1E3A5F]/40 bg-[#FBF9F5] p-6">
              <div className="text-[11px] font-semibold tracking-wide text-[#1E3A5F]">
                Zápisnica č. 2 — Rozdelenie ceny a Odmena
              </div>
              <h3 className="font-display mt-1 text-2xl font-semibold text-[#1C1917]">
                Poskytovateľ ↔ Objednávateľ
              </h3>
              <ul className="mt-4 space-y-2.5 text-[13.5px] leading-[1.6] text-[#44403C]">
                <li>
                  <strong>Odkaz na Zápisnicu č. 1:</strong> priamo identifikuje zloženú
                  {isDeferred ? ' konečnú ' : ' '}Kúpnu cenu u toho istého Notára
                  {isDeferred
                    ? ` (potvrdenú v Cenovom odporúčaní podľa Čl. III ods. 3.2 Zmluvy)`
                    : ''}
                  .
                </li>
                <li>
                  <strong>Prvá výplata (Objednávateľ):</strong>{' '}
                  <span className="font-legal-mono font-semibold text-[#1C1917]">
                    {formatEUR(calc.clientNetReceipt)}
                  </span>{' '}
                  na účet{' '}
                  <span className="font-legal-mono text-[12px]">{data.client.iban}</span>.
                </li>
                <li>
                  <strong>
                    Druhá výplata (Poskytovateľ — {isDeferred ? 'zvyšný rozdiel cien' : 'Odmena'}):
                  </strong>{' '}
                  {isDeferred && !data.includeModelExamples ? (
                    <>
                      <span className="font-semibold text-[#1E3A5F]">
                        {data.includeCoProviderOption
                          ? `${calc.primaryProviderSharePercent} % zo zvyšného rozdielu nad Cenu Objednávateľa`
                          : 'celý zvyšný rozdiel nad Cenu Objednávateľa'}
                      </span>{' '}
                    </>
                  ) : (
                    <>
                      <span className="font-legal-mono font-semibold text-[#1E3A5F]">
                        {formatEUR(
                          data.includeCoProviderOption
                            ? calc.primaryProviderShareAmount
                            : calc.providerTotalInvoice
                        )}
                      </span>
                      {data.includeCoProviderOption
                        ? ` (${calc.primaryProviderSharePercent} % z celkovej Odmeny ${formatEUR(calc.providerTotalInvoice)})`
                        : isDeferred
                          ? ' (modelovo; definitívna suma = rozdiel konečnej ceny)'
                          : ''}{' '}
                    </>
                  )}
                  na účet{' '}
                  <span className="font-legal-mono text-[12px]">{data.provider.iban}</span>.
                </li>
                {data.includeCoProviderOption && (
                  <li>
                    <strong>
                      Tretia výplata (ďalší Poskytovateľ — {data.coProviderName}):
                    </strong>{' '}
                    {isDeferred && !data.includeModelExamples ? (
                      <>
                        <span className="font-semibold text-[#1C1917]">
                          {data.coProviderSharePercent} % z Odmeny
                        </span>{' '}
                      </>
                    ) : (
                      <>
                        <span className="font-legal-mono font-semibold text-[#1C1917]">
                          {formatEUR(calc.coProviderShareAmount)}
                        </span>{' '}
                        ({data.coProviderSharePercent} % z Odmeny){' '}
                      </>
                    )}
                    na účet{' '}
                    <span className="font-legal-mono text-[12px]">{data.coProviderIban}</span>.
                    Pristúpi k 2. zápisnici a vystaví samostatnú faktúru.
                  </li>
                )}
                <li>
                  <strong>Neodvolateľnosť:</strong> pokyn nemožno jednostranne zmeniť ani
                  odvolať bez úradne osvedčeného písomného súhlasu Poskytovateľa. Lehota na
                  výplatu: do {data.escrowReleaseDays} pracovných dní.
                </li>
                <li>
                  <strong>Poradie podpisu:</strong> podpisuje sa najneskôr v ten istý deň ako
                  Zápisnica č. 1, alebo ešte pred podpisom Hlavnej zmluvy a Zápisnice č. 1.
                  Objednávateľ nesmie podpísať Hlavnú zmluvu ani Zápisnicu č. 1 skôr, než je
                  podpísaná Zápisnica č. 2.
                </li>
                <li>
                  <strong>Odporúčané posilnenie (§ 45 Ex. poriadku):</strong> samostatný
                  odsek o súhlase s priamou vykonateľnosťou záväzku na úhradu{' '}
                  {circumventionOn
                    ? data.includeModelExamples
                      ? `zmluvnej pokuty (${formatEUR(calc.penaltyAmount)}) v prípade obídenia Poskytovateľa.`
                      : `zmluvnej pokuty podľa Článku VII (${circumventionSummary}) v prípade obídenia Poskytovateľa.`
                    : `dohodnutej Odmeny podľa Článku III.`}
                </li>
                {data.notaryFeePaidBy === 'buyer_first_provider_second' && (
                  <li>
                    <strong>Poplatok za 2. zápisnicu:</strong> hradí Poskytovateľ.
                  </li>
                )}
              </ul>
            </section>
          </div>
        </article>
      )}

      {/* Priloha 4 — Consumer Information & Withdrawal Form (108/2024 Z. z.) */}
      {effectiveTab === 'priloha4' && isConsumer && (
        <article className="legal-sheet rounded-lg border border-[#DFD9CE] px-7 py-10 sm:px-12 print-only-full">
          <header className="border-b border-[#1C1917] pb-5">
            <div className="text-[11px] font-medium tracking-[0.12em] text-[#57534E]">
              Príloha č. 4 k Zmluve č. {data.contractNumber} · zákon č. 108/2024 Z. z.
            </div>
            <h2 className="font-display mt-2 text-3xl font-semibold text-[#1C1917]">
              Predzmluvné informácie, poučenie o odstúpení a vzorový formulár
            </h2>
          </header>

          <dl className="mt-6 divide-y divide-[#DFD9CE] border-b border-[#DFD9CE] text-[13.5px]">
            <div className="grid grid-cols-1 gap-2 py-3 sm:grid-cols-3">
              <dt className="font-medium text-[#57534E]">Obchodník (Poskytovateľ)</dt>
              <dd className="sm:col-span-2 text-[#1C1917]">
                {data.provider.name}, {data.provider.seat}, IČO: {data.provider.ico}
              </dd>
            </div>
            <div className="grid grid-cols-1 gap-2 py-3 sm:grid-cols-3">
              <dt className="font-medium text-[#57534E]">Spôsob uzatvorenia</dt>
              <dd className="sm:col-span-2 text-[#1C1917]">
                {getConsumerChannelLabel(data.consumerContractChannel)}
              </dd>
            </div>
            <div className="grid grid-cols-1 gap-2 py-3 sm:grid-cols-3">
              <dt className="font-medium text-[#57534E]">Cena a záloha</dt>
              <dd className="sm:col-span-2 text-[#1C1917]">
                Odmena = kladný rozdiel medzi Kúpnou cenou a pevnou Cenou Objednávateľa (
                {formatEUR(calc.clientBasePrice)}). Objednávateľ neplatí žiadnu zálohu vopred.
              </dd>
            </div>
            <div className="grid grid-cols-1 gap-2 py-3 sm:grid-cols-3">
              <dt className="font-medium text-[#57534E]">Trvanie a výpoveď</dt>
              <dd className="sm:col-span-2 text-[#1C1917]">
                Doba určitá {data.contractTermMonths} mesiacov s možnosťou výpovede bez
                poplatkov (výpovedná lehota 30 dní).
              </dd>
            </div>
            <div className="grid grid-cols-1 gap-2 py-3 sm:grid-cols-3">
              <dt className="font-medium text-[#57534E]">Reklamácie a kontakt</dt>
              <dd className="sm:col-span-2 text-[#1C1917]">
                {data.notificationEmailProvider} · {data.provider.phone} (vybavenie do 30 dní)
              </dd>
            </div>
            <div className="grid grid-cols-1 gap-2 py-3 sm:grid-cols-3">
              <dt className="font-medium text-[#57534E]">Dozor a ARS</dt>
              <dd className="sm:col-span-2 text-[#1C1917]">
                Slovenská obchodná inšpekcia (SOI), Bajkalská 21/A, 827 99 Bratislava
                (www.soi.sk) · Alternatívne riešenie sporov podľa zákona č. 391/2015 Z. z.
              </dd>
            </div>
          </dl>

          {data.consumerContractChannel === 'distance_or_off_premises' && (
            <div className="mt-7 space-y-5">
              <section className="rounded-md border border-[#1E3A5F]/35 bg-[#FBF9F5] p-5 text-[13.5px] leading-[1.6] text-[#292524]">
                <h3 className="font-display text-xl font-semibold text-[#1C1917]">
                  Súhlas so začatím poskytovania služieb pred uplynutím 14 dní
                </h3>
                <p className="mt-2">
                  ☐ Ako Objednávateľ (spotrebiteľ) <strong>výslovne žiadam</strong>, aby
                  Poskytovateľ začal poskytovať služby podľa Zmluvy č. {data.contractNumber}{' '}
                  pred uplynutím 14-dňovej lehoty na odstúpenie od Zmluvy, a beriem na
                  vedomie, že po úplnom poskytnutí služby strácam právo na odstúpenie od
                  Zmluvy (§ 19 ods. 1 písm. a) zákona č. 108/2024 Z. z.).
                </p>
                <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2">
                  <div>
                    <div className="border-b border-[#1C1917] pb-5" />
                    <div className="mt-1 text-[12px] text-[#57534E]">Dátum</div>
                  </div>
                  <div>
                    <div className="border-b border-[#1C1917] pb-5" />
                    <div className="mt-1 text-[12px] text-[#57534E]">
                      Podpis spotrebiteľa ({data.client.name})
                    </div>
                  </div>
                </div>
              </section>

              <section className="rounded-md border border-[#DFD9CE] bg-white p-5 text-[13px] leading-[1.6] text-[#44403C]">
                <h3 className="font-display text-xl font-semibold text-[#1C1917]">
                  Vzorový formulár na odstúpenie od zmluvy
                </h3>
                <p className="mt-1 text-[12px] text-[#57534E]">
                  (Vyplňte a zašlite len v prípade, ak si želáte odstúpiť od Zmluvy do 14 dní)
                </p>
                <div className="mt-3 space-y-2">
                  <p>
                    <strong>Komu:</strong> {data.provider.name}, {data.provider.seat},
                    e-mail: {data.notificationEmailProvider}
                  </p>
                  <p>
                    Týmto oznamujem, že odstupujem od Zmluvy o obchodnej a akvizičnej
                    spolupráci č. <strong>{data.contractNumber}</strong> uzatvorenej dňa{' '}
                    <strong>{data.dateOfSigning}</strong>.
                  </p>
                  <p>
                    Meno a priezvisko spotrebiteľa: {data.client.name}
                    <br />
                    Adresa trvalého pobytu: {data.client.seat}
                    <br />
                    Dátum: _______________ &nbsp;&nbsp; Podpis (iba pri listinnej forme):
                    _______________________
                  </p>
                </div>
              </section>
            </div>
          )}
        </article>
      )}

      {/* Email Templates */}
      {effectiveTab === 'email' && (
        <div className="space-y-6">
          <section className="rounded-lg border border-[#DFD9CE] bg-white p-6 sm:p-8">
            <div className="mb-5 flex flex-wrap items-center justify-between gap-4 border-b border-[#EBE6DF] pb-4">
              <div>
                <h2 className="font-display text-2xl font-semibold text-[#1C1917]">
                  1. E-mail na registráciu Kupujúceho
                </h2>
                <p className="mt-1 text-[13px] text-[#57534E]">
                  Odošlite z adresy <strong>{data.notificationEmailProvider}</strong> na{' '}
                  <strong>{data.notificationEmailClient}</strong> spolu s prílohou (Príloha č. 2).
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  copyText(
                    'email',
                    `Predmet: ${emailSubject}\n\n${emailBody}`,
                    'Registračný e-mail bol skopírovaný do schránky.'
                  )
                }
                className="inline-flex cursor-pointer items-center gap-2 whitespace-nowrap rounded-md bg-[#1E3A5F] px-4 py-2 text-[13px] font-medium text-white transition-colors hover:bg-[#152B48]"
              >
                {copiedId === 'email' ? (
                  <>
                    <Check className="h-4 w-4" aria-hidden="true" />
                    <span>Skopírované</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-4 w-4" aria-hidden="true" />
                    <span>Kopírovať registračný e-mail</span>
                  </>
                )}
              </button>
            </div>

            <div className="space-y-3 text-[13.5px]">
              <div className="rounded border border-[#DFD9CE] bg-[#FBF9F5] px-4 py-2.5">
                <span className="font-semibold text-[#57534E] mr-2">Predmet:</span>
                <span className="text-[#1C1917] font-medium">{emailSubject}</span>
              </div>
              <pre className="whitespace-pre-wrap rounded border border-[#DFD9CE] bg-[#FBF9F5] p-5 font-sans text-[13.5px] leading-[1.65] text-[#292524]">
                {emailBody}
              </pre>
            </div>
          </section>

          <section className="rounded-lg border border-[#DFD9CE] bg-white p-6 sm:p-8">
            <div className="mb-5 flex flex-wrap items-center justify-between gap-4 border-b border-[#EBE6DF] pb-4">
              <div>
                <h2 className="font-display text-2xl font-semibold text-[#1C1917]">
                  2. Cenové odporúčanie pred podpisom Kúpnej zmluvy
                </h2>
                <p className="mt-1 text-[13px] text-[#57534E]">
                  Odošlite najneskôr {data.priceRecommendationNoticeDays} dní pred uzatvorením
                  Hlavnej zmluvy, keď už máte vyrokovanú konečnú Kúpnu cenu (Čl. III ods. 3.2).
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  copyText(
                    'priceRec',
                    `Predmet: ${priceRecSubject}\n\n${priceRecBody}`,
                    'E-mail s Cenovým odporúčaním bol skopírovaný do schránky.'
                  )
                }
                className="inline-flex cursor-pointer items-center gap-2 whitespace-nowrap rounded-md border border-[#1E3A5F] bg-white px-4 py-2 text-[13px] font-medium text-[#1E3A5F] transition-colors hover:bg-[#1E3A5F]/6"
              >
                {copiedId === 'priceRec' ? (
                  <>
                    <Check className="h-4 w-4" aria-hidden="true" />
                    <span>Skopírované</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-4 w-4" aria-hidden="true" />
                    <span>Kopírovať Cenové odporúčanie</span>
                  </>
                )}
              </button>
            </div>

            <div className="space-y-3 text-[13.5px]">
              <div className="rounded border border-[#DFD9CE] bg-[#FBF9F5] px-4 py-2.5">
                <span className="font-semibold text-[#57534E] mr-2">Predmet:</span>
                <span className="text-[#1C1917] font-medium">{priceRecSubject}</span>
              </div>
              <pre className="whitespace-pre-wrap rounded border border-[#DFD9CE] bg-[#FBF9F5] p-5 font-sans text-[13.5px] leading-[1.65] text-[#292524]">
                {priceRecBody}
              </pre>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
