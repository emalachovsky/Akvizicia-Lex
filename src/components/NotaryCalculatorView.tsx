import type { ActiveView, ContractData, EscrowCalculation, VatRegime } from '../types/contract';
import {
  formatEUR,
  hasAnyPenalty,
  hasCircumventionPenalty,
} from '../data/defaultContract';
import { ArrowRight } from 'lucide-react';

interface NotaryCalculatorViewProps {
  data: ContractData;
  calc: EscrowCalculation;
  onChange: (next: ContractData) => void;
  onNavigate: (view: ActiveView) => void;
}

export function NotaryCalculatorView({
  data,
  calc,
  onChange,
  onNavigate,
}: NotaryCalculatorViewProps) {
  const updateField = <K extends keyof ContractData>(
    key: K,
    value: ContractData[K]
  ) => {
    onChange({ ...data, [key]: value });
  };

  const total = Math.max(1, calc.buyerTotalPayment);
  const clientPct = Math.min(100, (calc.clientNetReceipt / total) * 100);
  const providerNetPct = Math.min(
    100 - clientPct,
    (calc.providerNetRevenue / total) * 100
  );
  const vatPct = Math.max(0, 100 - clientPct - providerNetPct);

  const inputClass =
    'w-full rounded-md border border-[#D4CCC0] bg-white px-3.5 py-2.5 text-[14px] text-[#1C1917] font-legal-mono focus:border-[#1E3A5F] focus:outline-none focus:ring-1 focus:ring-[#1E3A5F]';

  const circumventionOn = hasCircumventionPenalty(data);
  const nonCompetePenaltyOn =
    data.includePenalties && data.includeStrictNonCompete && data.includeNonCompetePenalty;
  const confidentialityPenaltyOn =
    data.includePenalties && data.includeConfidentialityPenalty;
  const anyPenalty = hasAnyPenalty(data);

  const enabledTiers: Array<{ key: string; label: string; value: number; cardLabel: string }> = [];
  if (data.includePenaltyPercent) {
    enabledTiers.push({
      key: 'percent',
      label: `${data.penaltyPercent} % z Kúpnej ceny`,
      cardLabel: `${data.penaltyPercent} % z Kúpnej ceny`,
      value: calc.penaltyByPercent,
    });
  }
  if (data.includePenaltyMultiplier) {
    enabledTiers.push({
      key: 'multiplier',
      label: `${data.circumventionFeeMultiplier}-násobok Odmeny`,
      cardLabel: `${data.circumventionFeeMultiplier}× dohodnutá Odmena`,
      value: calc.penaltyByMultiplier,
    });
  }
  if (data.includePenaltyMin) {
    enabledTiers.push({
      key: 'min',
      label: 'Pevná minimálna suma',
      cardLabel: 'Minimálna hranica',
      value: data.penaltyMinEUR,
    });
  }

  const bindingTier = enabledTiers.reduce<(typeof enabledTiers)[number] | null>(
    (best, tier) => (!best || tier.value > best.value ? tier : best),
    null
  );
  const bindingPenaltySource = bindingTier?.label ?? '';

  return (
    <div className="mx-auto max-w-[1200px] px-6 py-10 lg:px-10">
      <div className="mb-8 border-b border-[#DFD9CE] pb-6">
        <div className="text-[12px] font-medium text-[#57534E]">
          Finančný a daňový prepočet · Automaticky synchronizované so zmluvou
        </div>
        <h1 className="font-display mt-1 text-4xl font-semibold text-[#1C1917]">
          Kalkulačka notárskeho rozdelenia a pokuty
        </h1>
        <p className="mt-2 max-w-2xl text-[14.5px] leading-[1.6] text-[#57534E]">
          Overte si presný tok peňazí cez notársku úschovu, dopad slovenskej DPH ({calc.vatRate} %) na
          vašu reálnu maržu, orientačný poplatok notára aj výslednú výšku zmluvných pokút podľa
          vášho nastavenia.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 items-start">
        {/* Controls Column */}
        <section className="space-y-5 rounded-lg border border-[#DFD9CE] bg-white p-6 lg:col-span-5">
          <div>
            <label className="mb-1.5 block text-[13px] font-medium text-[#1C1917]">
              Spôsob určenia Kúpnej ceny
            </label>
            <select
              value={data.pricingMode}
              onChange={(e) =>
                updateField(
                  'pricingMode',
                  e.target.value as ContractData['pricingMode']
                )
              }
              className="w-full rounded-md border border-[#D4CCC0] bg-white px-3.5 py-2.5 text-[13.5px] text-[#1C1917] focus:border-[#1E3A5F] focus:outline-none focus:ring-1 focus:ring-[#1E3A5F]"
            >
              <option value="deferred_recommendation">
                Odporučí Poskytovateľ až pred Kúpnou zmluvou
              </option>
              <option value="fixed_known">
                Predbežne známa už pri podpise Zmluvy
              </option>
            </select>
            {data.pricingMode === 'deferred_recommendation' && (
              <p className="mt-1.5 text-[12px] leading-[1.45] text-[#57534E]">
                Hodnota nižšie slúži na modelový prepočet. V zmluve sa uvedie ako
                ilustratívny príklad ku vzorcu výpočtu Odmeny.
              </p>
            )}
          </div>

          <div>
            <label className="mb-1.5 block text-[13px] font-medium text-[#1C1917]">
              Cena Objednávateľa (pevná pre predávajúceho, EUR)
            </label>
            <input
              type="number"
              min={0}
              step={5000}
              value={data.clientBasePrice}
              onChange={(e) =>
                updateField('clientBasePrice', Number(e.target.value) || 0)
              }
              className={inputClass}
            />
          </div>

          <div>
            <label className="mb-1.5 block text-[13px] font-medium text-[#1C1917]">
              {data.pricingMode === 'deferred_recommendation'
                ? 'Modelová Kúpna cena (odporučí sa neskôr, EUR)'
                : 'Ponúkaná Kúpna cena (pre Kupujúceho, EUR)'}
            </label>
            <input
              type="number"
              min={0}
              step={5000}
              value={data.offeredPurchasePrice}
              onChange={(e) =>
                updateField('offeredPurchasePrice', Number(e.target.value) || 0)
              }
              className={inputClass}
            />
            {!calc.isValidSpread && (
              <p className="mt-1.5 text-[12px] font-medium text-[#991B1B]">
                Kúpna cena musí byť vyššia ako Cena Objednávateľa, aby vznikla kladná Odmena.
              </p>
            )}
          </div>

          <div className="border-t border-[#EBE6DF] pt-4 space-y-3">
            <label className="flex cursor-pointer items-start gap-2.5 rounded-md border border-[#DFD9CE] bg-[#FBF9F5] p-3">
              <input
                type="checkbox"
                checked={data.simplifyVatInContract}
                onChange={(e) =>
                  updateField('simplifyVatInContract', e.target.checked)
                }
                className="mt-0.5 h-4 w-4 accent-[#1E3A5F]"
              />
              <span className="text-[12.5px] leading-[1.4] text-[#1C1917]">
                <strong>Neriešiť DPH v tejto zmluve</strong>
                <span className="block text-[#57534E]">
                  Cena predávajúceho je vždy bez DPH; DPH sa rieši až v Kúpnej zmluve a u notára.
                </span>
              </span>
            </label>

            <label className="flex cursor-pointer items-start gap-2.5 rounded-md border border-[#DFD9CE] bg-[#FBF9F5] p-3">
              <input
                type="checkbox"
                checked={data.includeModelExamples}
                onChange={(e) =>
                  updateField('includeModelExamples', e.target.checked)
                }
                className="mt-0.5 h-4 w-4 accent-[#1E3A5F]"
              />
              <span className="text-[12.5px] leading-[1.4] text-[#1C1917]">
                <strong>Zahrnúť modelové príklady do textu zmluvy</strong>
                <span className="block text-[#57534E]">
                  Kalkulačka ráta vždy; tento prepínač určuje, či sa ilustratívne sumy vypíšu do zmluvy.
                </span>
              </span>
            </label>

            {!data.simplifyVatInContract && (
              <>
                <label className="mb-2 block text-[13px] font-medium text-[#1C1917]">
                  Režim DPH Poskytovateľa
                </label>
                <div className="space-y-2">
                  {(
                    [
                      {
                        id: 'gross_included',
                        title: 'Platiteľ DPH — rozdiel je brutto',
                        desc: 'DPH sa počíta zhora z rozdielu cien (kupujúci neplatí nič naviac).',
                      },
                      {
                        id: 'net_plus_vat',
                        title: 'Platiteľ DPH — rozdiel je netto (+ DPH)',
                        desc: 'DPH sa pripočíta nad Kúpnu cenu a navýši sumu v notárskej úschove.',
                      },
                      {
                        id: 'non_payer',
                        title: 'Neplatiteľ DPH',
                        desc: 'Celý rozdiel cien je čistým príjmom Poskytovateľa bez DPH.',
                      },
                    ] as const
                  ).map((opt) => (
                    <label
                      key={opt.id}
                      className={`flex cursor-pointer items-start gap-3 rounded-md border p-3 transition-colors ${
                        data.vatRegime === opt.id
                          ? 'border-[#1E3A5F] bg-[#1E3A5F]/5'
                          : 'border-[#DFD9CE] bg-[#FBF9F5] hover:bg-[#F2EEE7]'
                      }`}
                    >
                      <input
                        type="radio"
                        name="vatRegime"
                        checked={data.vatRegime === opt.id}
                        onChange={() => updateField('vatRegime', opt.id as VatRegime)}
                        className="mt-1 accent-[#1E3A5F]"
                      />
                      <div>
                        <div className="text-[13px] font-semibold text-[#1C1917]">
                          {opt.title}
                        </div>
                        <div className="text-[12px] text-[#57534E]">{opt.desc}</div>
                      </div>
                    </label>
                  ))}
                </div>

                {data.vatRegime !== 'non_payer' && (
                  <div>
                    <label className="mb-1.5 block text-[13px] font-medium text-[#1C1917]">
                      Sadzba DPH (%)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={30}
                      value={data.vatRate}
                      onChange={(e) => updateField('vatRate', Number(e.target.value) || 23)}
                      className={inputClass}
                    />
                  </div>
                )}
              </>
            )}
          </div>

          <div className="border-t border-[#EBE6DF] pt-4 space-y-3">
            <label className="flex cursor-pointer items-start gap-2.5 rounded-md border border-[#DFD9CE] bg-[#FBF9F5] p-3">
              <input
                type="checkbox"
                checked={data.includePenalties}
                onChange={(e) => updateField('includePenalties', e.target.checked)}
                className="mt-0.5 h-4 w-4 accent-[#78350F]"
              />
              <span className="text-[12.5px] leading-[1.4] text-[#1C1917]">
                <strong>Zahrnúť zmluvné pokuty do zmluvy</strong>
                <span className="block text-[#57534E]">
                  Po odškrtnutí sa zmluvné pokuty vynechajú z celého textu zmluvy aj príloh.
                </span>
              </span>
            </label>

            {data.includePenalties && (
              <div className="space-y-3">
                <div className="text-[13px] font-semibold text-[#78350F]">
                  Zapnutie a nastavenie jednotlivých pokút
                </div>

                <div className="space-y-2 rounded-md border border-[#E7E0D5] bg-[#FBF9F5] p-3">
                  <div className="text-[11.5px] font-semibold text-[#78350F]">
                    Pokuta za obídenie (najvyššia zo zapnutých)
                  </div>

                  <div className="flex items-center justify-between gap-3 rounded border border-[#DFD9CE] bg-white px-3 py-2">
                    <label className="flex cursor-pointer items-center gap-2 text-[12.5px] text-[#1C1917]">
                      <input
                        type="checkbox"
                        checked={data.includePenaltyPercent}
                        onChange={(e) =>
                          updateField('includePenaltyPercent', e.target.checked)
                        }
                        className="h-3.5 w-3.5 accent-[#78350F]"
                      />
                      <span>% z Kúpnej ceny</span>
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={50}
                      disabled={!data.includePenaltyPercent}
                      value={data.penaltyPercent}
                      onChange={(e) =>
                        updateField('penaltyPercent', Number(e.target.value) || 15)
                      }
                      className="w-24 rounded-md border border-[#D4CCC0] bg-white px-2.5 py-1.5 text-right text-[13px] text-[#1C1917] font-legal-mono disabled:bg-[#F3EFEA] disabled:text-[#A8A29E] focus:border-[#1E3A5F] focus:outline-none focus:ring-1 focus:ring-[#1E3A5F]"
                    />
                  </div>

                  <div className="flex items-center justify-between gap-3 rounded border border-[#DFD9CE] bg-white px-3 py-2">
                    <label className="flex cursor-pointer items-center gap-2 text-[12.5px] text-[#1C1917]">
                      <input
                        type="checkbox"
                        checked={data.includePenaltyMultiplier}
                        onChange={(e) =>
                          updateField('includePenaltyMultiplier', e.target.checked)
                        }
                        className="h-3.5 w-3.5 accent-[#78350F]"
                      />
                      <span>× Odmena</span>
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={5}
                      step={0.5}
                      disabled={!data.includePenaltyMultiplier}
                      value={data.circumventionFeeMultiplier}
                      onChange={(e) =>
                        updateField(
                          'circumventionFeeMultiplier',
                          Number(e.target.value) || 2
                        )
                      }
                      className="w-24 rounded-md border border-[#D4CCC0] bg-white px-2.5 py-1.5 text-right text-[13px] text-[#1C1917] font-legal-mono disabled:bg-[#F3EFEA] disabled:text-[#A8A29E] focus:border-[#1E3A5F] focus:outline-none focus:ring-1 focus:ring-[#1E3A5F]"
                    />
                  </div>

                  <div className="flex items-center justify-between gap-3 rounded border border-[#DFD9CE] bg-white px-3 py-2">
                    <label className="flex cursor-pointer items-center gap-2 text-[12.5px] text-[#1C1917]">
                      <input
                        type="checkbox"
                        checked={data.includePenaltyMin}
                        onChange={(e) =>
                          updateField('includePenaltyMin', e.target.checked)
                        }
                        className="h-3.5 w-3.5 accent-[#78350F]"
                      />
                      <span>Min. suma (EUR)</span>
                    </label>
                    <input
                      type="number"
                      min={0}
                      step={5000}
                      disabled={!data.includePenaltyMin}
                      value={data.penaltyMinEUR}
                      onChange={(e) =>
                        updateField('penaltyMinEUR', Number(e.target.value) || 0)
                      }
                      className="w-28 rounded-md border border-[#D4CCC0] bg-white px-2.5 py-1.5 text-right text-[13px] text-[#1C1917] font-legal-mono disabled:bg-[#F3EFEA] disabled:text-[#A8A29E] focus:border-[#1E3A5F] focus:outline-none focus:ring-1 focus:ring-[#1E3A5F]"
                    />
                  </div>
                </div>

                <div className="space-y-2 rounded-md border border-[#E7E0D5] bg-[#FBF9F5] p-3">
                  <div className="text-[11.5px] font-semibold text-[#78350F]">
                    Samostatné pevné pokuty
                  </div>

                  {data.includeStrictNonCompete && (
                    <div className="flex items-center justify-between gap-3 rounded border border-[#DFD9CE] bg-white px-3 py-2">
                      <label className="flex cursor-pointer items-center gap-2 text-[12.5px] text-[#1C1917]">
                        <input
                          type="checkbox"
                          checked={data.includeNonCompetePenalty}
                          onChange={(e) =>
                            updateField('includeNonCompetePenalty', e.target.checked)
                          }
                          className="h-3.5 w-3.5 accent-[#78350F]"
                        />
                        <span>Konkurenčná doložka (EUR)</span>
                      </label>
                      <input
                        type="number"
                        min={0}
                        step={5000}
                        disabled={!data.includeNonCompetePenalty}
                        value={data.nonCompetePenaltyEUR}
                        onChange={(e) =>
                          updateField('nonCompetePenaltyEUR', Number(e.target.value) || 0)
                        }
                        className="w-28 rounded-md border border-[#D4CCC0] bg-white px-2.5 py-1.5 text-right text-[13px] text-[#1C1917] font-legal-mono disabled:bg-[#F3EFEA] disabled:text-[#A8A29E] focus:border-[#1E3A5F] focus:outline-none focus:ring-1 focus:ring-[#1E3A5F]"
                      />
                    </div>
                  )}

                  <div className="flex items-center justify-between gap-3 rounded border border-[#DFD9CE] bg-white px-3 py-2">
                    <label className="flex cursor-pointer items-center gap-2 text-[12.5px] text-[#1C1917]">
                      <input
                        type="checkbox"
                        checked={data.includeConfidentialityPenalty}
                        onChange={(e) =>
                          updateField('includeConfidentialityPenalty', e.target.checked)
                        }
                        className="h-3.5 w-3.5 accent-[#78350F]"
                      />
                      <span>Porušenie mlčanlivosti (EUR)</span>
                    </label>
                    <input
                      type="number"
                      min={0}
                      step={1000}
                      disabled={!data.includeConfidentialityPenalty}
                      value={data.confidentialityPenaltyEUR}
                      onChange={(e) =>
                        updateField(
                          'confidentialityPenaltyEUR',
                          Number(e.target.value) || 0
                        )
                      }
                      className="w-28 rounded-md border border-[#D4CCC0] bg-white px-2.5 py-1.5 text-right text-[13px] text-[#1C1917] font-legal-mono disabled:bg-[#F3EFEA] disabled:text-[#A8A29E] focus:border-[#1E3A5F] focus:outline-none focus:ring-1 focus:ring-[#1E3A5F]"
                    />
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="border-t border-[#EBE6DF] pt-4 space-y-3">
            <label className="flex cursor-pointer items-start gap-2.5">
              <input
                type="checkbox"
                checked={data.includeCoProviderOption}
                onChange={(e) =>
                  updateField('includeCoProviderOption', e.target.checked)
                }
                className="mt-0.5 h-4 w-4 accent-[#1E3A5F]"
              />
              <span className="text-[13px] font-medium text-[#1C1917]">
                Deliť Odmenu aj s ďalšou s.r.o. (2. zápisnica)
              </span>
            </label>
            {data.includeCoProviderOption && (
              <div className="space-y-1.5">
                <label className="mb-1 block text-[12px] text-[#57534E]">
                  Modelový podiel ďalšej s.r.o. z Odmeny (%)
                </label>
                <input
                  type="number"
                  min={1}
                  max={95}
                  value={data.coProviderSharePercent}
                  onChange={(e) =>
                    updateField(
                      'coProviderSharePercent',
                      Math.min(95, Math.max(0, Number(e.target.value) || 0))
                    )
                  }
                  className={inputClass}
                />
                <p className="text-[11.5px] leading-[1.4] text-[#78716C]">
                  Len pre interný prepočet — presné delenie sa určí až v Druhej notárskej
                  zápisnici.
                </p>
              </div>
            )}
          </div>
        </section>

        {/* Results Column */}
        <section className="space-y-6 lg:col-span-7">
          {/* Proportional Split Bar */}
          <div className="rounded-lg border border-[#DFD9CE] bg-white p-6">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div className="text-[13px] font-medium text-[#57534E]">
                Celková platba Kupujúceho do 1. notárskej zápisnice
              </div>
              <div className="font-legal-mono text-2xl font-semibold text-[#1C1917]">
                {formatEUR(calc.buyerTotalPayment)}
              </div>
            </div>

            <div
              className="mt-5 flex h-8 w-full overflow-hidden rounded"
              role="img"
              aria-label="Graf rozdelenia kúpnej ceny v notárskej úschove"
            >
              <div
                style={{ width: `${clientPct}%` }}
                className="bg-[#57534E] transition-[width] duration-200"
                title={`Objednávateľ: ${formatEUR(calc.clientNetReceipt)}`}
              />
              <div
                style={{ width: `${providerNetPct}%` }}
                className="bg-[#1E3A5F] transition-[width] duration-200"
                title={`Čistá Odmena bez DPH: ${formatEUR(calc.providerNetRevenue)}`}
              />
              {vatPct > 0 && (
                <div
                  style={{ width: `${vatPct}%` }}
                  className="bg-[#B45309] transition-[width] duration-200"
                  title={`DPH (${data.vatRate} %): ${formatEUR(calc.providerVatAmount)}`}
                />
              )}
            </div>

            <div className="mt-4 grid grid-cols-1 gap-3 text-[13px] sm:grid-cols-3">
              <div className="border-t border-[#57534E] pt-2">
                <div className="text-[12px] text-[#57534E]">
                  Objednávateľ ({clientPct.toFixed(1)} %)
                </div>
                <div className="font-legal-mono mt-0.5 font-semibold text-[#1C1917]">
                  {formatEUR(calc.clientNetReceipt)}
                </div>
              </div>
              <div className="border-t border-[#1E3A5F] pt-2">
                <div className="text-[12px] text-[#1E3A5F]">
                  Vaša Odmena bez DPH ({providerNetPct.toFixed(1)} %)
                </div>
                <div className="font-legal-mono mt-0.5 font-semibold text-[#1E3A5F]">
                  {formatEUR(calc.providerNetRevenue)}
                </div>
              </div>
              <div className="border-t border-[#B45309] pt-2">
                <div className="text-[12px] text-[#78350F]">
                  DPH {data.vatRate} % ({vatPct.toFixed(1)} %)
                </div>
                <div className="font-legal-mono mt-0.5 font-semibold text-[#78350F]">
                  {formatEUR(calc.providerVatAmount)}
                </div>
              </div>
            </div>
          </div>

          {/* Detailed Ledger Table */}
          <div className="overflow-hidden rounded-lg border border-[#DFD9CE] bg-white">
            <div className="border-b border-[#DFD9CE] bg-[#F2EEE7] px-6 py-3.5 text-[13px] font-semibold text-[#1C1917]">
              Podrobný rozpis plnení a poplatkov
            </div>
            <table className="w-full border-collapse text-[13.5px]">
              <tbody className="divide-y divide-[#EBE6DF]">
                <tr>
                  <td className="px-6 py-3 text-[#44403C]">
                    Výplata na účet Objednávateľa (Zápisnica č. 2)
                  </td>
                  <td className="px-6 py-3 text-right font-legal-mono font-medium text-[#1C1917]">
                    {formatEUR(calc.clientNetReceipt)}
                  </td>
                </tr>
                <tr>
                  <td className="px-6 py-3 text-[#44403C]">
                    Výplata na účet Poskytovateľa — celková Odmena (Zápisnica č. 2)
                  </td>
                  <td className="px-6 py-3 text-right font-legal-mono font-semibold text-[#1E3A5F]">
                    {formatEUR(calc.providerTotalInvoice)}
                  </td>
                </tr>
                {data.includeCoProviderOption && (
                  <>
                    <tr className="bg-[#FBF9F5]/70">
                      <td className="px-6 py-2.5 pl-10 text-[13px] text-[#57534E]">
                        ↳ Pôvodný Poskytovateľ ({calc.primaryProviderSharePercent} %)
                      </td>
                      <td className="px-6 py-2.5 text-right font-legal-mono text-[13px] text-[#1E3A5F]">
                        {formatEUR(calc.primaryProviderShareAmount)}
                      </td>
                    </tr>
                    <tr className="bg-[#FBF9F5]/70">
                      <td className="px-6 py-2.5 pl-10 text-[13px] text-[#57534E]">
                        ↳ Ďalšia s.r.o. — {data.coProviderName} ({data.coProviderSharePercent} %)
                      </td>
                      <td className="px-6 py-2.5 text-right font-legal-mono text-[13px] text-[#1C1917]">
                        {formatEUR(calc.coProviderShareAmount)}
                      </td>
                    </tr>
                  </>
                )}
                <tr>
                  <td className="px-6 py-3 text-[#44403C]">
                    Percentuálna prirážka k cene Objednávateľa
                  </td>
                  <td className="px-6 py-3 text-right font-legal-mono text-[#1C1917]">
                    +{calc.marginPercentOfBase.toFixed(2)} %
                  </td>
                </tr>
                <tr>
                  <td className="px-6 py-3 text-[#44403C]">
                    Orientačný poplatok notára za úschovu bez DPH (Vyhl. 31/1993 Z. z.)
                  </td>
                  <td className="px-6 py-3 text-right font-legal-mono text-[#57534E]">
                    ~{formatEUR(calc.estimatedNotaryCustodyFee)}
                  </td>
                </tr>
                <tr>
                  <td className="px-6 py-3 text-[#44403C]">
                    Orientačný poplatok notára s {data.vatRate} % DPH
                  </td>
                  <td className="px-6 py-3 text-right font-legal-mono text-[#57534E]">
                    ~{formatEUR(calc.estimatedNotaryCustodyFeeWithVat)}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* Contractual Penalty Simulation */}
          {circumventionOn ? (
            <div className="rounded-lg border border-[#78350F]/30 bg-white p-6">
              <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#EBE6DF] pb-4">
                <div>
                  <div className="text-[12px] font-semibold text-[#78350F]">
                    Zmluvná pokuta pri priamom obídení Poskytovateľa (Čl. VII ods. 7.1)
                  </div>
                  <div className="mt-1 text-[13px] text-[#57534E]">
                    {enabledTiers.length > 1 ? (
                      <>
                        Uplatní sa najvyššia z {enabledTiers.length} zapnutých hodnôt (aktuálne
                        rozhoduje: <strong>{bindingPenaltySource}</strong>).
                      </>
                    ) : (
                      <>
                        Zapnutá je 1 zložka výpočtu: <strong>{bindingPenaltySource}</strong>.
                      </>
                    )}
                  </div>
                </div>
                <div className="font-legal-mono text-2xl font-semibold text-[#78350F]">
                  {formatEUR(calc.penaltyAmount)}
                </div>
              </div>

              <div
                className={`mt-4 grid grid-cols-1 gap-3 text-[13px] ${
                  enabledTiers.length === 3
                    ? 'sm:grid-cols-3'
                    : enabledTiers.length === 2
                      ? 'sm:grid-cols-2'
                      : ''
                }`}
              >
                {enabledTiers.map((tier) => (
                  <div key={tier.key} className="rounded bg-[#FBF9F5] p-3">
                    <div className="text-[12px] text-[#57534E]">{tier.cardLabel}</div>
                    <div className="font-legal-mono mt-1 font-semibold text-[#1C1917]">
                      {formatEUR(tier.value)}
                    </div>
                  </div>
                ))}
              </div>

              <p className="mt-4 text-[12.5px] leading-[1.55] text-[#57534E]">
                Okrem tejto sumy má Poskytovateľ nárok na uhradenie pôvodnej Odmeny (
                {formatEUR(calc.providerTotalInvoice)}) a náhradu škody presahujúcu pokutu.
                {nonCompetePenaltyOn && (
                  <>
                    {' '}
                    Za porušenie konkurenčnej doložky platí samostatná pokuta{' '}
                    <strong className="font-legal-mono">
                      {formatEUR(data.nonCompetePenaltyEUR)}
                    </strong>
                    .
                  </>
                )}
                {confidentialityPenaltyOn && (
                  <>
                    {' '}
                    Za porušenie mlčanlivosti platí samostatná pokuta{' '}
                    <strong className="font-legal-mono">
                      {formatEUR(data.confidentialityPenaltyEUR)}
                    </strong>
                    .
                  </>
                )}
              </p>
            </div>
          ) : anyPenalty ? (
            <div className="rounded-lg border border-[#78350F]/30 bg-white p-6 space-y-3">
              <div className="text-[12px] font-semibold text-[#78350F]">
                Aktívne pevné zmluvné pokuty (Čl. VII)
              </div>
              <p className="text-[13px] text-[#57534E]">
                Pokuta za priame obídenie je vypnutá — uplatnia sa len nižšie uvedené zapnuté
                pokuty, popri nároku na pôvodnú Odmenu ({formatEUR(calc.providerTotalInvoice)}) a
                náhradu škody:
              </p>
              <div className="grid grid-cols-1 gap-3 text-[13px] sm:grid-cols-2">
                {nonCompetePenaltyOn && (
                  <div className="rounded bg-[#FBF9F5] p-3">
                    <div className="text-[12px] text-[#57534E]">
                      Porušenie konkurenčnej doložky
                    </div>
                    <div className="font-legal-mono mt-1 font-semibold text-[#78350F]">
                      {formatEUR(data.nonCompetePenaltyEUR)}
                    </div>
                  </div>
                )}
                {confidentialityPenaltyOn && (
                  <div className="rounded bg-[#FBF9F5] p-3">
                    <div className="text-[12px] text-[#57534E]">
                      Porušenie mlčanlivosti
                    </div>
                    <div className="font-legal-mono mt-1 font-semibold text-[#78350F]">
                      {formatEUR(data.confidentialityPenaltyEUR)}
                    </div>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="rounded-lg border border-[#DFD9CE] bg-[#FBF9F5] p-5 text-[13px] leading-[1.55] text-[#57534E]">
              <strong className="text-[#1C1917]">Zmluvné pokuty sú vypnuté.</strong> V
              návrhu zmluvy, prílohách ani vo Worde (.docx) nebude žiadna zmluvná pokuta —
              zostáva iba nárok na vyplatenie dohodnutej Odmeny (
              <span className="font-legal-mono font-medium text-[#1C1917]">
                {formatEUR(calc.providerTotalInvoice)}
              </span>
              ) a zákonnú náhradu škody.
            </div>
          )}

          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => onNavigate('zmluva')}
              className="inline-flex cursor-pointer items-center gap-2 whitespace-nowrap rounded-md bg-[#1E3A5F] px-5 py-2.5 text-[14px] font-medium text-white transition-colors hover:bg-[#152B48]"
            >
              <span>Zobraziť aktualizovanú zmluvu</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
