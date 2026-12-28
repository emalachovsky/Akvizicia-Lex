import type { ContractData, EscrowCalculation } from '../types/contract';
import {
  formatEUR,
  getNotaryFeePayerLabel,
  getNotaryLabel,
  getVatRegimeLabel,
  hasAnyPenalty,
  hasCircumventionPenalty,
  isConsumerModeActive,
} from '../data/defaultContract';

export interface ContractSubitemEntry {
  key: string;
  text: string;
  isOverridden: boolean;
}

export interface ContractArticle {
  number: string;
  title: string;
  clauses: Array<{
    code: string;
    key: string;
    text: string;
    isOverridden?: boolean;
    subitems?: string[];
    subitemEntries?: ContractSubitemEntry[];
  }>;
  lawyerNote: {
    heading: string;
    body: string;
    riskLevel: 'critical' | 'protection' | 'tax';
  };
}

export function getClauseKey(articleNumber: string, clauseCode: string): string {
  return `${articleNumber}::${clauseCode}`;
}

export function getSubitemKey(
  articleNumber: string,
  clauseCode: string,
  index: number
): string {
  return `${articleNumber}::${clauseCode}::sub::${index}`;
}

export function buildContractArticles(
  data: ContractData,
  calc: EscrowCalculation
): ContractArticle[] {
  const articles = buildRawContractArticles(data, calc);
  const overrides =
    data.clauseOverrides && typeof data.clauseOverrides === 'object'
      ? data.clauseOverrides
      : {};
  const subOverrides =
    data.subitemOverrides && typeof data.subitemOverrides === 'object'
      ? data.subitemOverrides
      : {};
  const deleted = new Set(
    Array.isArray(data.deletedClauses)
      ? data.deletedClauses.filter((item): item is string => typeof item === 'string')
      : []
  );

  return articles.map((article) => ({
    ...article,
    clauses: article.clauses
      .filter((clause) => !deleted.has(getClauseKey(article.number, clause.code)))
      .map((clause) => {
        const key = getClauseKey(article.number, clause.code);
        const hasOverride =
          Object.prototype.hasOwnProperty.call(overrides, key) &&
          typeof overrides[key] === 'string';
        const rawSubs = clause.subitems ?? [];
        const entries: ContractSubitemEntry[] = rawSubs
          .map((sub, idx) => {
            const subKey = getSubitemKey(article.number, clause.code, idx);
            const isSubOverridden =
              Object.prototype.hasOwnProperty.call(subOverrides, subKey) &&
              typeof subOverrides[subKey] === 'string';
            return {
              key: subKey,
              text: isSubOverridden ? subOverrides[subKey] : sub,
              isOverridden: isSubOverridden,
            };
          })
          .filter((entry) => entry.text.trim().length > 0);

        return {
          ...clause,
          key,
          text: hasOverride ? overrides[key] : clause.text,
          isOverridden: hasOverride,
          subitems: rawSubs.length > 0 ? entries.map((e) => e.text) : undefined,
          subitemEntries: rawSubs.length > 0 ? entries : undefined,
        };
      }),
  }));
}

interface RawContractArticle {
  number: string;
  title: string;
  clauses: Array<{
    code: string;
    text: string;
    subitems?: string[];
  }>;
  lawyerNote: {
    heading: string;
    body: string;
    riskLevel: 'critical' | 'protection' | 'tax';
  };
}

function buildRawContractArticles(
  data: ContractData,
  calc: EscrowCalculation
): RawContractArticle[] {
  const isDeferred = data.pricingMode === 'deferred_recommendation';
  const isConsumer = isConsumerModeActive(data);
  const anyPenalty = hasAnyPenalty(data);
  const circumventionOn = hasCircumventionPenalty(data);
  const nonCompetePenOn =
    data.includePenalties &&
    data.includeStrictNonCompete &&
    data.includeNonCompetePenalty;
  const confidentialityPenOn =
    data.includePenalties && data.includeConfidentialityPenalty;

  const article7Clauses: Array<{ code: string; text: string; subitems?: string[] }> = [];
  let art7Idx = 1;
  const nextArt7Code = () => `7.${art7Idx++}.`;

  let circumventionCode: string | null = null;
  let penaltyClauseCount = 0;

  if (anyPenalty) {
    if (circumventionOn) {
      circumventionCode = nextArt7Code();
      penaltyClauseCount++;
      const tierItems: Array<{ label: string; desc: string }> = [];
      const letter = (i: number) => `${String.fromCharCode(97 + i)})`;
      if (data.includePenaltyPercent) {
        tierItems.push({
          label: `${data.penaltyPercent} %`,
          desc: isDeferred
            ? `${data.penaltyPercent} % zo skutočnej konečnej Kúpnej ceny dojednanej v Hlavnej zmluve alebo v Cenovom odporúčaní (podľa toho, čo je vyššie${data.includeModelExamples ? `; modelovo ${formatEUR(calc.penaltyByPercent)}` : ''})`
            : `${data.penaltyPercent} % z celkovej skutočnej Kúpnej ceny transakcie${data.includeModelExamples ? ` (orientačne ${formatEUR(calc.penaltyByPercent)})` : ''}`,
        });
      }
      if (data.includePenaltyMultiplier) {
        tierItems.push({
          label: `${data.circumventionFeeMultiplier}× Odmena`,
          desc: isDeferred
            ? `${data.circumventionFeeMultiplier}-násobok Odmeny vypočítanej zo skutočnej alebo odporúčanej Kúpnej ceny${data.includeModelExamples ? ` (modelovo ${formatEUR(calc.penaltyByMultiplier)})` : ''}`
            : `${data.circumventionFeeMultiplier}-násobok dohodnutej Odmeny Poskytovateľa podľa Prílohy č. 1${data.includeModelExamples ? ` (orientačne ${formatEUR(calc.penaltyByMultiplier)})` : ''}`,
        });
      }
      if (data.includePenaltyMin) {
        tierItems.push({
          label: `${formatEUR(data.penaltyMinEUR)}`,
          desc: isDeferred
            ? `pevná minimálna suma ${formatEUR(data.penaltyMinEUR)} (uplatní sa vždy aj v prípade, že konečná Kúpna cena ešte nebola určená alebo ju Objednávateľ zatají)`
            : `pevná minimálna suma ${formatEUR(data.penaltyMinEUR)}`,
        });
      }

      if (tierItems.length === 1) {
        article7Clauses.push({
          code: circumventionCode,
          text: `Zmluvná pokuta za priame obídenie Poskytovateľa: V prípade, ak Objednávateľ obíde Poskytovateľa a uzavrie Hlavnú zmluvu alebo inú ekonomicky ekvivalentnú transakciu (podľa Článku VI) priamo alebo nepriamo s Kupujúcim, ktorého kontakt Poskytovateľ zabezpečil a oznámil podľa Článku IV, alebo s jeho prepojenou osobou podľa bodu 6.3, a to bez účasti Poskytovateľa, bez uzatvorenia Druhej notárskej zápisnice alebo bez vyplatenia Odmeny Poskytovateľovi, je Objednávateľ povinný zaplatiť Poskytovateľovi zmluvnú pokutu vo výške: ${tierItems[0].desc}.`,
        });
      } else {
        const countWord = tierItems.length === 2 ? 'dvoch súm' : 'troch súm';
        const subitems = tierItems.map((item, idx) => {
          const suffix =
            idx < tierItems.length - 2
              ? ','
              : idx === tierItems.length - 2
                ? ', alebo'
                : '.';
          return `${letter(idx)} ${item.desc}${suffix}`;
        });
        if (data.includeModelExamples) {
          subitems.push(
            isDeferred
              ? `Modelová rozhodná výška zmluvnej pokuty pri cene ${formatEUR(calc.offeredPurchasePrice)}: ${formatEUR(calc.penaltyAmount)}.`
              : `Aktuálna rozhodná výška zmluvnej pokuty podľa zadaných parametrov transakcie: ${formatEUR(calc.penaltyAmount)}.`
          );
        }
        article7Clauses.push({
          code: circumventionCode,
          text: `Zmluvná pokuta za priame obídenie Poskytovateľa: V prípade, ak Objednávateľ obíde Poskytovateľa a uzavrie Hlavnú zmluvu alebo inú ekonomicky ekvivalentnú transakciu (podľa Článku VI) priamo alebo nepriamo s Kupujúcim, ktorého kontakt Poskytovateľ zabezpečil a oznámil podľa Článku IV, alebo s jeho prepojenou osobou podľa bodu 6.3, a to bez účasti Poskytovateľa, bez uzatvorenia Druhej notárskej zápisnice alebo bez vyplatenia Odmeny Poskytovateľovi, je Objednávateľ povinný zaplatiť Poskytovateľovi zmluvnú pokutu vo výške najvyššej z nasledujúcich ${countWord}:`,
          subitems,
        });
      }
    } else {
      article7Clauses.push({
        code: nextArt7Code(),
        text: `Nárok na Odmenu a náhradu škody pri obídení Poskytovateľa: V prípade, ak Objednávateľ obíde Poskytovateľa a uzavrie Hlavnú zmluvu alebo inú ekonomicky ekvivalentnú transakciu (podľa Článku VI) priamo alebo nepriamo s Kupujúcim oznámeným podľa Článku IV alebo s jeho prepojenou osobou podľa bodu 6.3 bez účasti Poskytovateľa alebo bez vyplatenia Odmeny cez notársku úschovu podľa Článku V, zostáva v plnom rozsahu zachovaný nárok Poskytovateľa na zaplatenie dohodnutej Odmeny podľa Článku III (vypočítanej zo skutočnej alebo odporúčanej Kúpnej ceny), ako aj právo na náhradu skutočne vzniknutej škody vrátane ušlého zisku.`,
      });
    }

    if (nonCompetePenOn) {
      penaltyClauseCount++;
      article7Clauses.push({
        code: nextArt7Code(),
        text: `Zmluvná pokuta za porušenie konkurenčnej doložky: Za každé jednotlivé porušenie prísnej konkurenčnej doložky podľa bodu 6.4 (najmä využitie konkurenčného sprostredkovateľa na kontakt zabezpečený Poskytovateľom alebo vyzradenie cenovej stratégie Poskytovateľa) alebo za nesplnenie informačnej povinnosti podľa bodu 6.6 je Objednávateľ povinný zaplatiť Poskytovateľovi zmluvnú pokutu vo výške ${formatEUR(data.nonCompetePenaltyEUR)}.`,
      });
    }

    if (confidentialityPenOn) {
      penaltyClauseCount++;
      article7Clauses.push({
        code: nextArt7Code(),
        text: `Zmluvná pokuta za porušenie mlčanlivosti: V prípade, ak Objednávateľ poruší povinnosť mlčanlivosti podľa Článku VIII, je povinný zaplatiť Poskytovateľovi zmluvnú pokutu vo výške ${formatEUR(data.confidentialityPenaltyEUR)} za každé jednotlivé preukázané porušenie.`,
      });
    }

    article7Clauses.push({
      code: nextArt7Code(),
      text: isConsumer
        ? `Splatnosť, primeranosť a náhrada škody: Každá zmluvná pokuta podľa tohto Článku bola medzi Zmluvnými stranami osobitne a individuálne dojednaná po predchádzajúcej diskusii a je splatná do 14 dní odo dňa doručenia písomnej výzvy Poskytovateľa na jeho bankový účet uvedený v záhlaví tejto Zmluvy. Zmluvné strany vyhlasujú, že výška dojednaných zmluvných pokút zodpovedá hodnote transakcie a investovaným akvizičným nákladom a považujú ju za primeranú. Zaplatením zmluvnej pokuty nie je dotknuté právo na náhradu škody v zákonnom rozsahu ani kogentné práva Objednávateľa ako spotrebiteľa podľa Občianskeho zákonníka.`
        : `Splatnosť, kumulácia a náhrada škody: Každá zmluvná pokuta podľa tohto Článku je splatná do 7 pracovných dní odo dňa doručenia písomnej výzvy Poskytovateľa na jeho bankový účet uvedený v záhlaví tejto Zmluvy. Zmluvné strany v zmysle § 300 a § 301 Obchodného zákonníka výslovne vyhlasujú, že výška dojednaných zmluvných pokút zodpovedá hodnote transakcie, investovaným akvizičným nákladom a strate dôveryhodnosti, a preto ju považujú za plne primeranú. Zaplatením zmluvnej pokuty nezaniká nárok Poskytovateľa na zaplatenie pôvodnej Odmeny, ani nárok na splnenie zabezpečenej povinnosti, ani nárok na náhradu škody v plnej výške vrátane ušlého zisku (§ 300 a § 379 Obchodného zákonníka; § 545 ods. 2 Občianskeho zákonníka sa v zmysle obchodnoprávnej úpravy nepoužije).`,
    });

    const penaltyCodes = article7Clauses
      .filter((c) => c.text.startsWith('Zmluvná pokuta'))
      .map((c) => c.code.replace(/\.$/, ''));
    const cumulationLead =
      penaltyCodes.length > 1
        ? `Zmluvné pokuty podľa bodov ${penaltyCodes[0]} až ${penaltyCodes[penaltyCodes.length - 1]} možno v prípade súbehu viacerých samostatných porušení uplatňovať kumulatívne. `
        : '';

    article7Clauses.push({
      code: nextArt7Code(),
      text: `${cumulationLead}Pri omeškaní s úhradou akéhokoľvek peňažného záväzku podľa tejto Zmluvy má oprávnená strana nárok na zákonný úrok z omeškania v obchodnoprávnych vzťahoch podľa § 369 Obchodného zákonníka${
        isConsumer
          ? ' (pri spotrebiteľovi sa uplatnia zákonné obmedzenia Občianskeho zákonníka)'
          : ' a paušálnu náhradu nákladov spojených s uplatnením pohľadávky'
      }.`,
    });
  } else {
    article7Clauses.push({
      code: nextArt7Code(),
      text: `Nárok na Odmenu a náhradu škody pri obídení Poskytovateľa: V prípade, ak Objednávateľ obíde Poskytovateľa a uzavrie Hlavnú zmluvu alebo inú ekonomicky ekvivalentnú transakciu (podľa Článku VI) priamo alebo nepriamo s Kupujúcim oznámeným podľa Článku IV alebo s jeho prepojenou osobou podľa bodu 6.3 bez účasti Poskytovateľa alebo bez vyplatenia Odmeny cez notársku úschovu podľa Článku V, zostáva v plnom rozsahu zachovaný nárok Poskytovateľa na zaplatenie dohodnutej Odmeny podľa Článku III (vypočítanej zo skutočnej alebo odporúčanej Kúpnej ceny), ako aj právo na náhradu skutočne vzniknutej škody vrátane ušlého zisku.`,
    });
    article7Clauses.push({
      code: nextArt7Code(),
      text: `Pri omeškaní s úhradou akéhokoľvek peňažného záväzku podľa tejto Zmluvy má oprávnená strana nárok na zákonný úrok z omeškania podľa § 369 Obchodného zákonníka${
        isConsumer
          ? ' (pri spotrebiteľovi sa uplatnia zákonné obmedzenia Občianskeho zákonníka)'
          : ' a paušálnu náhradu nákladov spojených s uplatnením pohľadávky'
      }.`,
    });
  }

  let exekucnyTitulCode: string | null = null;
  if (data.includeExekucnyTitulNote) {
    exekucnyTitulCode = nextArt7Code();
    article7Clauses.push({
      code: exekucnyTitulCode,
      text: circumventionCode
        ? `Notárska zápisnica ako exekučný titul (voliteľné zabezpečenie): Zmluvné strany sa môžu osobitne dohodnúť, že záväzok Objednávateľa uhradiť Odmenu a zmluvnú pokutu za obídenie Poskytovateľa podľa bodu ${circumventionCode.replace(/\.$/, '')} bude zároveň spísaný do osobitnej notárskej zápisnice so súhlasom s priamou vykonateľnosťou v zmysle § 45 ods. 2 písm. c) zákona č. 233/1995 Z. z. (Exekučný poriadok).`
        : `Notárska zápisnica ako exekučný titul (voliteľné zabezpečenie): Zmluvné strany sa môžu osobitne dohodnúť, že záväzok Objednávateľa uhradiť Odmenu podľa Článku III bude zároveň spísaný do osobitnej notárskej zápisnice so súhlasom s priamou vykonateľnosťou v zmysle § 45 ods. 2 písm. c) zákona č. 233/1995 Z. z. (Exekučný poriadok).`,
    });
  }

  const vatClause = data.simplifyVatInContract
    ? `Daňový režim a prípadná DPH pri predaji Predmetu prevodu nie sú predmetom tejto Zmluvy a budú výlučne upravené v Hlavnej zmluve (Kúpnej zmluve) a pri finančnom vysporiadaní u Notára. Cena Objednávateľa je vždy stanovená bez DPH. Prípadná zákonná DPH vzťahujúca sa na Odmenu Poskytovateľa (ak je Poskytovateľ ku dňu dodania platiteľom DPH) sa riadi platnými právnymi predpismi SR.`
    : data.vatRegime === 'non_payer'
      ? `Výpočet a fakturácia Odmeny Poskytovateľa sa v momente vystavenia faktúry riadia príslušnými platnými právnymi predpismi o dani z pridanej hodnoty (najmä zákonom č. 222/2004 Z. z. o DPH). Ak Poskytovateľ ku dňu dodania služby nie je platiteľom DPH, Odmena predstavuje konečnú cenu.`
      : data.vatRegime === 'gross_included'
        ? `Výpočet, uplatnenie DPH a fakturácia Odmeny Poskytovateľa sa v momente vystavenia faktúry riadia príslušnými platnými právnymi predpismi o dani z pridanej hodnoty (najmä zákonom č. 222/2004 Z. z. o DPH v znení účinnom ku dňu dodania služby). Odmena určená podľa tohto Článku zahŕňa prípadnú DPH v aktuálnej zákonnej sadzbe (brutto).`
        : `Výpočet, uplatnenie DPH a fakturácia Odmeny Poskytovateľa sa v momente vystavenia faktúry riadia príslušnými platnými právnymi predpismi o dani z pridanej hodnoty (najmä zákonom č. 222/2004 Z. z. o DPH v znení účinnom ku dňu dodania služby). K Odmene určenej podľa tohto Článku bude pripočítaná prípadná DPH v aktuálnej zákonnej sadzbe (netto + DPH).`;

  const priceFloorClause = data.includePriceFloorProtection
    ? isDeferred
      ? `Ak sa Objednávateľ a Kupujúci po doručení Cenového odporúčania Poskytovateľa dohodnú na znížení konečnej Kúpnej ceny oproti odporúčanej Kúpnej cene bez predchádzajúceho výslovného písomného súhlasu Poskytovateľa, nemá takéto zníženie vplyv na nárok Poskytovateľa na Odmenu vypočítanú z odporúčanej Kúpnej ceny; rozdiel do výšky pôvodne vypočítanej Odmeny znáša zo svojho podielu výlučne Objednávateľ, ak sa Zmluvné strany nedohodnú písomne inak.`
      : `Ak sa Objednávateľ a Kupujúci po oznámení Kupujúceho dohodnú na znížení Kúpnej ceny oproti cene predloženej Poskytovateľom bez predchádzajúceho výslovného písomného súhlasu Poskytovateľa, nemá takéto zníženie vplyv na nárok Poskytovateľa na Odmenu; rozdiel do výšky pôvodne dohodnutej Odmeny znáša zo svojho podielu výlučne Objednávateľ, ak sa Zmluvné strany nedohodnú písomne inak.`
    : `Akékoľvek zníženie konečnej Kúpnej ceny oproti cene odporúčanej alebo predloženej Poskytovateľom podlieha písomnej dohode Objednávateľa a Poskytovateľa, ktorá určí upravený pomer rozdelenia finančných prostriedkov v notárskej úschove ešte pred podpisom Kúpnej zmluvy.`;

  const nonSolicitationClause = data.includeNonSolicitation
    ? `Počas trvania Ochranného obdobia sa Objednávateľ zaväzuje nevykonávať kroky smerujúce k priamemu alebo nepriamemu obídeniu Poskytovateľa, nekontaktovať predstaveného Kupujúceho za účelom uzatvorenia Hlavnej zmluvy bez účasti Poskytovateľa a neposkytovať informácie o transakčnej štruktúre alebo kontaktoch tretím osobám za účelom vylúčenia nároku Poskytovateľa na Odmenu.`
    : `Zmluvné strany sa zaväzujú postupovať v súlade so zásadami poctivého obchodného styku (§ 265 Obchodného zákonníka) a zdržať sa konania, ktoré by zmarilo účel tejto Zmluvy.`;

  const disputeClause =
    !isConsumer && data.disputeForum === 'arbitration'
      ? `Všetky spory, ktoré vzniknú z tejto Zmluvy alebo v súvislosti s ňou vrátane sporov o jej platnosť, výklad, porušenie alebo ukončenie, budú s konečnou platnosťou rozhodnuté v rozhodcovskom konaní pred stálym rozhodcovským súdom: ${data.arbitrationCourtName}, podľa jeho štatútu a rokovacieho poriadku jedným rozhodcom, pričom miestom rozhodcovského konania bude ${data.placeOfSigning} a jazykom konania slovenský jazyk.`
      : `Všetky spory vzniknuté z tejto Zmluvy alebo v súvislosti s ňou budú Zmluvné strany prednostne riešiť mimosúdne dohodou${
          isConsumer
            ? ' (prípadne prostredníctvom alternatívneho riešenia spotrebiteľských sporov podľa zákona č. 391/2015 Z. z.)'
            : ''
        }. Ak nedôjde k dohode do 30 dní odo dňa písomného uplatnenia nároku, na rozhodnutie sporu budú vecne a miestne príslušné všeobecné súdy Slovenskej republiky podľa príslušných ustanovení Civilného sporového poriadku.`;

  return [
    {
      number: 'Článok I',
      title: 'Úvodné ustanovenia a právna kvalifikácia zmluvy',
      clauses: [
        {
          code: '1.1.',
          text: isConsumer
            ? `Táto Zmluva o obchodnej a akvizičnej spolupráci (ďalej len „Zmluva“) sa uzatvára ako nepomenovaná (inominátna) zmluva v zmysle ustanovenia § 269 ods. 2 zákona č. 513/1991 Zb. Obchodný zákonník v znení neskorších predpisov (ďalej len „Obchodný zákonník“), pričom Zmluvné strany sa v zmysle § 262 ods. 1 Obchodného zákonníka výslovne a písomne dohodli, že ich záväzkový vzťah sa bude spravovať režimom Obchodného zákonníka. V súlade s § 262 ods. 4 Obchodného zákonníka týmto výslovne zostáva nedotknutá povinná ochrana Objednávateľa ako spotrebiteľa podľa § 52 až § 54 Občianskeho zákonníka a zákona č. 108/2024 Z. z. o ochrane spotrebiteľa.`
            : data.clientEntityType === 'fo'
              ? `Táto Zmluva o obchodnej a akvizičnej spolupráci (ďalej len „Zmluva“) sa uzatvára ako nepomenovaná (inominátna) zmluva v zmysle ustanovenia § 269 ods. 2 zákona č. 513/1991 Zb. Obchodný zákonník v znení neskorších predpisov (ďalej len „Obchodný zákonník“), pričom Zmluvné strany sa v zmysle § 262 ods. 1 Obchodného zákonníka výslovne a písomne dohodli, že tento ich záväzkový vzťah sa bude spravovať režimom Obchodného zákonníka (FO koná v rámci svojej podnikateľskej/majetkovej správy).`
              : `Táto Zmluva o obchodnej a akvizičnej spolupráci (ďalej len „Zmluva“) sa uzatvára ako nepomenovaná (inominátna) zmluva v zmysle ustanovenia § 269 ods. 2 zákona č. 513/1991 Zb. Obchodný zákonník v znení neskorších predpisov (ďalej len „Obchodný zákonník“), a to medzi podnikateľmi pri ich podnikateľskej činnosti v zmysle § 261 ods. 1 Obchodného zákonníka.`,
        },
        {
          code: '1.2.',
          text: `Zmluvné strany výslovne konštatujú a potvrdzujú, že táto Zmluva nie je zmluvou o sprostredkovaní podľa § 642 a nasl. Obchodného zákonníka, zmluvou o obchodnom zastúpení podľa § 652 a nasl. Obchodného zákonníka, príkaznou či mandátnou zmluvou, ani zmluvou o poskytovaní realitných služieb alebo viazanej živnosti sprostredkovania predaja, prenájmu a kúpy nehnuteľností podľa zákona č. 455/1991 Zb. o živnostenskom podnikaní.`,
        },
        {
          code: '1.3.',
          text: `Poskytovateľ vystupuje v rámci tejto Zmluvy ako nezávislý externý obchodný partner — akvizičný manažér. Táto Zmluva nezakladá pracovnoprávny vzťah, vzťah závislej práce v zmysle zákona č. 311/2001 Z. z. Zákonník práce, združenie podľa § 829 Občianskeho zákonníka ani oprávnenie Poskytovateľa konať v mene alebo na účet Objednávateľa, ak nie je v osobitnom písomnom splnomocnení uvedené inak.`,
        },
      ],
      lawyerNote: {
        heading: isConsumer
          ? 'FO ako spotrebiteľ: § 262 ods. 4 + zák. 108/2024'
          : data.clientEntityType === 'fo'
            ? 'FO ako Objednávateľ: voľba OBZ (§ 262)'
            : 'Kľúčová ochrana: § 269 ods. 2 OBZ',
        body: isConsumer
          ? 'Spotrebiteľská ochrana je zapnutá: v Článku XIII a Prílohe č. 4 sú zapracované predzmluvné informácie, poučenie o 14-dňovom odstúpení aj potvrdenie individuálneho dojednania. V praxi naďalej nepodpisujte rezervačné zmluvy ani nepreberajte zálohy.'
          : data.clientEntityType === 'fo'
            ? 'Keďže Objednávateľ je fyzická osoba, vzťah nespadá automaticky pod § 261 OBZ. Výslovná písomná voľba OBZ podľa § 262 ods. 1 OBZ umožňuje použiť inominátnu zmluvu a zmluvné pokuty. Ak FO predáva súkromný majetok mimo podnikania, nechajte zapnutú ochranu spotrebiteľa.'
            : 'Výslovné vylúčenie §§ 642–651 OBZ a realitnej činnosti je nutným, nie však jediným predpokladom. V praxi nesmiete kupujúcemu podpisovať rezervačné zmluvy ani preberať zálohy — tým by došlo k rekvalifikácii na neoprávnenú realitnú činnosť (pokuta od živnostenského úradu).',
        riskLevel: 'critical',
      },
    },
    {
      number: 'Článok II',
      title: 'Predmet obchodnej spolupráce a vymedzenie úloh',
      clauses: [
        {
          code: '2.1.',
          text: `Predmetom tejto Zmluvy je vzájomná obchodná spolupráca spočívajúca vo výkone akvizičných, vyhľadávacích, marketingových a obchodno-konzultačných činností Poskytovateľa v prospech Objednávateľa s cieľom vyhľadať a identifikovať vhodného obchodného partnera — potenciálneho kupujúceho (ďalej len „Kupujúci“) pre realizáciu odplatného prevodu predmetu transakcie špecifikovaného v Prílohe č. 1 tejto Zmluvy (ďalej len „Predmet prevodu“): ${data.transactionSubject}.`,
        },
        {
          code: '2.2.',
          text: `Úlohou Poskytovateľa v pozícii akvizičného manažéra je najmä:`,
          subitems: [
            'a) prieskum trhu a cielené oslovovanie potenciálnych nadobúdateľov a investorov na vlastné náklady a vlastné podnikateľské riziko,',
            isDeferred
              ? 'b) informačné predstavenie Predmetu prevodu potenciálnym Kupujúcim a následné odovzdanie cenového odporúčania Objednávateľovi pred uzatvorením Hlavnej zmluvy postupom podľa Článku III,'
              : 'b) informačné predstavenie Predmetu prevodu potenciálnym Kupujúcim na základe podkladov Objednávateľa podľa Článku III tejto Zmluvy,',
            'c) predbežné vyhodnotenie bonity a serióznosti záujmu Kupujúceho a odovzdanie prvotného kontaktu Objednávateľovi,',
            'd) formálne oznámenie identifikačných a kontaktných údajov Kupujúceho Objednávateľovi postupom podľa Článku IV tejto Zmluvy,',
            'e) obchodná súčinnosť pri koordinácii podmienok transakcie a uzatvorenia dvoch notárskych zápisníc u príslušného notára.',
          ],
        },
        {
          code: '2.3.',
          text: `Úlohou Objednávateľa je najmä:`,
          subitems: [
            'a) poskytnúť Poskytovateľovi úplné, pravdivé a aktuálne informácie a podklady potrebné na prezentáciu Predmetu prevodu,',
            'b) bezodkladne informovať Poskytovateľa o právnych vadách, záložných právach, vecných bremenách, súdnych sporoch alebo akýchkoľvek zmenách týkajúcich sa Predmetu prevodu,',
            'c) zabezpečiť riadnu súčinnosť pri uzatvorení zmluvy o prevode (ďalej len „Hlavná zmluva“) a oboch notárskych zápisníc podľa Článku V tejto Zmluvy,',
            'd) zdržať sa akéhokoľvek konania smerujúceho k obchádzaniu práv Poskytovateľa podľa Článku VI tejto Zmluvy.',
          ],
        },
        {
          code: '2.4.',
          text: `Poskytovateľ neposkytuje právne služby podľa zákona č. 586/2003 Z. z. o advokácii, daňové poradenstvo ani znaleckú činnosť. Vyhotovenie Hlavnej zmluvy a notárskych zápisníc zabezpečia odborne spôsobilé osoby (advokát alebo notár).`,
        },
      ],
      lawyerNote: {
        heading: 'Substancia nad formou',
        body: 'Formulácia aktivít sa cielene drží rámca voľných živností (prieskum trhu, marketing, obchodné poradenstvo, akvizícia partnerov). Zahrnutie bodu 2.4 chráni Poskytovateľa pred neoprávneným výkonom advokácie a zodpovednosťou za právne vady Kúpnej zmluvy.',
        riskLevel: 'protection',
      },
    },
    {
      number: 'Článok III',
      title: data.simplifyVatInContract
        ? 'Cenový mechanizmus a Odmena Poskytovateľa'
        : 'Cenový mechanizmus, Odmena Poskytovateľa a daňové podmienky',
      clauses: [
        {
          code: '3.1.',
          text: `Objednávateľ stanovuje svoju pevnú minimálnu predajnú cenu za Predmet prevodu, ktorú má Objednávateľ obdržať po úspešnom uskutočnení transakcie, a to vždy bez DPH (ďalej len „Cena Objednávateľa“). Pre aktuálny Predmet prevodu uvedený v Prílohe č. 1 je Cena Objednávateľa stanovená vo výške ${formatEUR(data.clientBasePrice)} bez DPH.`,
        },
        ...(isDeferred
          ? [
              {
                code: '3.2.',
                text: `Určenie konečnej Kúpnej ceny pred uzatvorením Hlavnej zmluvy (odložené určenie ceny): Zmluvné strany výslovne konštatujú, že ku dňu podpisu tejto Zmluvy nie je konečná predajná cena pre Kupujúceho (ďalej len „Kúpna cena“) ešte známa ani pevne určená. Poskytovateľ je oprávnený oslovovať potenciálnych Kupujúcich, zisťovať ich predbežný cenový záujem a odporučiť Objednávateľovi výšku Kúpnej ceny písomne alebo e-mailom (ďalej len „Cenové odporúčanie“) najmenej ${data.priceRecommendationNoticeDays} dní pred plánovaným uzatvorením Hlavnej zmluvy a notárskych zápisníc. Objednávateľ si zachováva právo rozhodnúť, či Hlavnú zmluvu za odporúčanú Kúpnu cenu uzavrie; ak však Kúpna cena dosahuje najmenej Cenu Objednávateľa a Objednávateľ transakciu s Kupujúcim uzavrie, záväzne platí vzorec výpočtu Odmeny podľa ods. 3.3.`,
              },
              {
                code: '3.3.',
                text: `Objektívne určiteľný výpočet Odmeny: V záujme zabezpečenia právnej určitosti tejto Zmluvy v zmysle § 269 ods. 2 Obchodného zákonníka sa Zmluvné strany dohodli, že zmluvnou odmenou Poskytovateľa (ďalej len „Odmena“) je vždy kladný rozdiel medzi konečnou Kúpnou cenou uvedenou v Hlavnej zmluve (uhradenou Kupujúcim do notárskej úschovy) a Cenou Objednávateľa:`,
                subitems: [
                  `Odmena = Konečná Kúpna cena (odporúčaná a uhradená Kupujúcim) − Cena Objednávateľa`,
                  ...(data.includeModelExamples
                    ? [
                        `Modelový ilustratívny príklad (nepredstavuje záväznú konečnú cenu): ak bude odporúčaná Kúpna cena ${formatEUR(calc.offeredPurchasePrice)}, potom pri Cene Objednávateľa ${formatEUR(calc.clientBasePrice)} predstavuje Odmena ${formatEUR(Math.max(0, calc.grossSpread))}.`,
                      ]
                    : []),
                ],
              },
              {
                code: '3.4.',
                text: `Daň z pridanej hodnoty (DPH): ${vatClause}`,
              },
              {
                code: '3.5.',
                text: priceFloorClause,
              },
              {
                code: '3.6.',
                text: data.simplifyVatInContract
                  ? `Nárok na Odmenu vzniká okamihom splnenia podmienok pre uvoľnenie peňažných prostriedkov z notárskej úschovy určených v Hlavnej zmluve a v notárskych zápisniciach podľa Článku V tejto Zmluvy.`
                  : `Nárok na Odmenu vzniká okamihom splnenia podmienok pre uvoľnenie peňažných prostriedkov z notárskej úschovy určených v Hlavnej zmluve a v príslušných notárskych zápisniciach podľa Článku V tejto Zmluvy. Dňom dodania služby pre účely zákona č. 222/2004 Z. z. o DPH je deň splnenia uvedených odkladacích podmienok a vzniku neodvolateľného nároku na výplatu z notárskej úschovy.`,
              },
              {
                code: '3.7.',
                text: data.includeCoProviderOption
                  ? `Poskytovateľ (príp. každý ďalší Poskytovateľ určený v Druhej notárskej zápisnici podľa Článku V ods. 5.3) vystaví Objednávateľovi samostatnú faktúru na svoj príslušný podiel Odmeny najneskôr do 15 dní odo dňa vzniku nároku na Odmenu. Splatnosť každej faktúry sa považuje za uhradenú okamihom bezhotovostného pripísania príslušnej sumy z notárskej úschovy na bankový účet uvedeného Poskytovateľa.`
                  : `Poskytovateľ vystaví Objednávateľovi riadny účtovný doklad — faktúru na definitívnu sumu Odmeny najneskôr do 15 dní odo dňa vzniku nároku na Odmenu. Splatnosť faktúry sa považuje za uhradenú okamihom bezhotovostného pripísania Odmeny z notárskej úschovy na bankový účet Poskytovateľa uvedený v záhlaví tejto Zmluvy.`,
              },
              {
                code: '3.8.',
                text: `Každá zo Zmluvných strán znáša svoje vlastné náklady spojené s výkonom svojej činnosti podľa tejto Zmluvy (najmä marketingové, cestovné a administratívne náklady Poskytovateľa), ak nie je v Prílohe č. 1 písomne dohodnuté inak.`,
              },
            ]
          : [
              {
                code: '3.2.',
                text: `Poskytovateľ je oprávnený ponúknuť Predmet prevodu Kupujúcemu za celkovú kúpnu cenu vyššiu, než je Cena Objednávateľa (ďalej len „Kúpna cena“; v aktuálnej transakcii predbežne ${formatEUR(data.offeredPurchasePrice)}). Kladný rozdiel medzi skutočne dohodnutou a uhradenou Kúpnou cenou a Cenou Objednávateľa predstavuje zmluvnú odmenu Poskytovateľa (ďalej len „Odmena“):`,
                subitems: [
                  `Odmena = Kúpna cena (uhradená Kupujúcim) − Cena Objednávateľa`,
                  ...(data.includeModelExamples
                    ? [
                        `Orientačný prepočet pre Prílohu č. 1: ${formatEUR(calc.offeredPurchasePrice)} − ${formatEUR(calc.clientBasePrice)} = ${formatEUR(Math.max(0, calc.grossSpread))}.`,
                      ]
                    : []),
                ],
              },
              {
                code: '3.3.',
                text: `Daň z pridanej hodnoty (DPH): ${vatClause}`,
              },
              {
                code: '3.4.',
                text: priceFloorClause,
              },
              {
                code: '3.5.',
                text: data.simplifyVatInContract
                  ? `Nárok na Odmenu vzniká okamihom splnenia podmienok pre uvoľnenie peňažných prostriedkov z notárskej úschovy určených v Hlavnej zmluve a v notárskych zápisniciach podľa Článku V tejto Zmluvy.`
                  : `Nárok na Odmenu vzniká okamihom splnenia podmienok pre uvoľnenie peňažných prostriedkov z notárskej úschovy určených v Hlavnej zmluve a v príslušných notárskych zápisniciach podľa Článku V tejto Zmluvy. Dňom dodania služby pre účely zákona č. 222/2004 Z. z. o DPH je deň splnenia uvedených odkladacích podmienok a vzniku neodvolateľného nároku na výplatu z notárskej úschovy.`,
              },
              {
                code: '3.6.',
                text: data.includeCoProviderOption
                  ? `Poskytovateľ (príp. každý ďalší Poskytovateľ určený v Druhej notárskej zápisnici podľa Článku V ods. 5.3) vystaví Objednávateľovi samostatnú faktúru na svoj príslušný podiel Odmeny najneskôr do 15 dní odo dňa vzniku nároku na Odmenu. Splatnosť každej faktúry sa považuje za uhradenú okamihom bezhotovostného pripísania príslušnej sumy z notárskej úschovy na bankový účet uvedeného Poskytovateľa.`
                  : `Poskytovateľ vystaví Objednávateľovi riadny účtovný doklad — faktúru na sumu Odmeny najneskôr do 15 dní odo dňa vzniku nároku na Odmenu. Splatnosť faktúry sa považuje za uhradenú okamihom bezhotovostného pripísania Odmeny z notárskej úschovy na bankový účet Poskytovateľa uvedený v záhlaví tejto Zmluvy.`,
              },
              {
                code: '3.7.',
                text: `Každá zo Zmluvných strán znáša svoje vlastné náklady spojené s výkonom svojej činnosti podľa tejto Zmluvy (najmä marketingové, cestovné a administratívne náklady Poskytovateľa), ak nie je v Prílohe č. 1 písomne dohodnuté inak.`,
              },
            ]),
      ],
      lawyerNote: data.simplifyVatInContract
        ? {
            heading: 'Zjednodušený režim: DPH sa rieši až v Kúpnej zmluve',
            body: `Táto zmluva slúži výlučne na vyhľadanie kupujúceho a určenie Odmeny. Cena Objednávateľa (${formatEUR(data.clientBasePrice)}) je vždy uvedená bez DPH a daňový režim samotného predaja sa vyrieši až v Kúpnej zmluve a u notára.`,
            riskLevel: 'tax',
          }
        : {
            heading: !data.clientIsVatPayer
              ? data.clientEntityType === 'fo'
                ? 'FO neplatiteľ DPH · daňové riziko predaja'
                : 's.r.o. neplatiteľ DPH · obrat DPH'
              : isDeferred
                ? 'Platnosť pri neznámej konečnej cene + 23 % DPH'
                : 'Pozor na 23 % DPH a daňový základ',
            body: `${
              isDeferred
                ? `Pri neznámej konečnej cene stačí jednoznačný vzorec Odmeny (Kúpna cena − Cena Objednávateľa). `
                : ''
            }${
              !data.clientIsVatPayer && data.clientEntityType === 'fo'
                ? `Objednávateľ (FO) predáva mimo režimu DPH (pri splnení 5-ročného vlastníctva môže byť príjem z predaja pozemku oslobodený podľa § 9 zák. č. 595/2003 Z. z.; faktúru Poskytovateľa si FO neúčtuje ako platiteľ DPH). `
                : !data.clientIsVatPayer
                  ? `Objednávateľ (s.r.o.) nie je platiteľom DPH — pri predaji pozemku alebo projektu so stavebným povolením však overte limit obratu pre povinnú registráciu za platiteľa DPH (§ 4 zák. č. 222/2004 Z. z.). `
                  : ''
            }Režim DPH na Odmene Poskytovateľa: ${getVatRegimeLabel(data.vatRegime, data.vatRate)}.`,
            riskLevel: 'tax',
          },
    },
    {
      number: 'Článok IV',
      title: 'Postup oznamovania a registrácia Kupujúceho',
      clauses: [
        {
          code: '4.1.',
          text: `Poskytovateľ oznámi Objednávateľovi identifikačné a kontaktné údaje vytypovaného Kupujúceho jedným z nasledujúcich spôsobov:`,
          subitems: [
            `a) elektronickou poštou (e-mailom) odoslanou z adresy Poskytovateľa (${data.notificationEmailProvider}) na adresu Objednávateľa (${data.notificationEmailClient}), a to buď priamo v tele e-mailovej správy alebo ako elektronickú prílohu (najmä formou vyplneného Evidenčného listu Kupujúceho podľa Prílohy č. 2 tejto Zmluvy), alebo`,
            `b) písomným odovzdaním vyplnenej Prílohy č. 2 tejto Zmluvy (Evidenčného listu oznámeného Kupujúceho) s písomným potvrdením o jej odovzdaní a prevzatí podpísaným Objednávateľom (alebo osobou oprávnenou konať v jeho mene) s uvedením dátumu prevzatia.`,
          ],
        },
        {
          code: '4.2.',
          text: isDeferred
            ? `Oznámenie sa považuje za riadne doručené okamihom odoslania e-mailovej správy na určenú e-mailovú adresu Objednávateľa s časovou pečiatkou servera, alebo okamihom podpisu písomného potvrdenia o odovzdaní a prevzatí Prílohy č. 2 Objednávateľom (ďalej len „Okamih registrácie“). V oznámení Poskytovateľ uvedie minimálne obchodné meno/meno a priezvisko Kupujúceho, IČO alebo iný identifikátor (ak je známy), kontaktnú osobu a e-mail alebo telefónne číslo; konkrétnu konečnú Kúpnu cenu môže Poskytovateľ odporučiť až následne v Cenovom odporúčaní pred uzatvorením Hlavnej zmluvy (Článok III ods. 3.2).`
            : `Oznámenie sa považuje za riadne doručené okamihom odoslania e-mailovej správy na určenú e-mailovú adresu Objednávateľa s časovou pečiatkou servera, alebo okamihom podpisu písomného potvrdenia o odovzdaní a prevzatí Prílohy č. 2 Objednávateľom (ďalej len „Okamih registrácie“). V oznámení Poskytovateľ uvedie minimálne obchodné meno/meno a priezvisko Kupujúceho, IČO alebo iný identifikátor (ak je známy), kontaktnú osobu, e-mail alebo telefónne číslo a ponúkanú Kúpnu cenu (prípadne jej rámec).`,
        },
        {
          code: '4.3.',
          text: `Námietka predchádzajúceho kontaktu: Ak Objednávateľ tvrdí, že s oznámeným Kupujúcim viedol konkrétne a aktívne obchodné rokovania ohľadne prevodu toho istého Predmetu prevodu už pred Okamihom registrácie, je povinný túto skutočnosť písomne oznámiť Poskytovateľovi najneskôr do ${data.priorContactProofDays} pracovných dní odo dňa Okamihu registrácie a zároveň ju dôveryhodne preukázať (napr. e-mailovou komunikáciou, podpísanou dohodou o mlčanlivosti alebo zápisom z rokovania s datovaním predchádzajúcim Okamihu registrácie).`,
        },
        {
          code: '4.4.',
          text: `Ak Objednávateľ námietku podľa ods. 4.3 neuplatní včas alebo ju nepreukáže hodnoverným dôkazom, platí nevyvrátiteľná domnienka, že Kupujúci bol riadnym spôsobom predstavený Poskytovateľom a vzťahujú sa naňho ustanovenia o Odmene a ochrane podľa tejto Zmluvy.`,
        },
      ],
      lawyerNote: {
        heading: 'Dôkazné bremeno je na Objednávateľovi',
        body: `Oznámenie kontaktu je platné e-mailom aj písomným potvrdením o prevzatí odovzdanej Prílohy č. 2. Lehota ${data.priorContactProofDays} pracovné dni zabraňuje účelovému tvrdeniu typu „toho sme už poznali“ — pasívne uloženie kontaktu v CRM alebo vizitka nestačí.`,
        riskLevel: 'protection',
      },
    },
    {
      number: 'Článok V',
      title: 'Realizácia obchodu u notára — mechanizmus dvoch notárskych zápisníc',
      clauses: [
        {
          code: '5.1.',
          text: data.notaryAnnouncedLater
            ? `Zmluvné strany sa výslovne dohodli, že finančné vysporiadanie každej transakcie realizovanej s Kupujúcim oznámeným podľa Článku IV sa uskutoční bezvýhradne prostredníctvom notárskej úschovy peňazí podľa § 70 a nasl. zákona č. 323/1992 Zb. o notároch a notárskej činnosti (Notársky poriadok) u nestranného notára (ďalej len „Notár“). Konkrétne meno a sídlo Notára bude určené a písomne alebo e-mailom oznámené Zmluvným stranám najneskôr pred podpisom Kúpnej zmluvy (Hlavnej zmluvy).`
            : `Zmluvné strany sa výslovne dohodli, že finančné vysporiadanie každej transakcie realizovanej s Kupujúcim oznámeným podľa Článku IV sa uskutoční bezvýhradne prostredníctvom notárskej úschovy peňazí podľa § 70 a nasl. zákona č. 323/1992 Zb. o notároch a notárskej činnosti (Notársky poriadok) u nestranného notára: ${getNotaryLabel(data)} (ďalej len „Notár“), ak sa Zmluvné strany písomne nedohodnú na inom Notárovi.`,
        },
        {
          code: '5.2.',
          text: `Za účelom zabezpečenia právnej istoty všetkých účastníkov a presného rozdelenia Kúpnej ceny sa u Notára vyhotovia a uzatvoria dve vzájomne obsahovo prepojené a synchronizované notárske zápisnice o notárskej úschove (príp. o právnych úkonoch a neodvolateľných platobných pokynoch):`,
          subitems: [
            `a) Prvá notárska zápisnica (medzi Kupujúcim a Objednávateľom): upravuje zloženie celej konečnej Kúpnej ceny Kupujúcim do notárskej úschovy, účel úschovy a presné podmienky jej uvoľnenia po splnení podmienok dohodnutých v Hlavnej zmluve (napr. povolenie vkladu vlastníckeho práva do katastra nehnuteľností alebo zápis zmeny spoločníka v obchodnom registri) spolu so všeobecným krížovým odkazom, že zložená suma bude rozdelená a vyplatená oprávneným príjemcom podľa neodvolateľného platobného pokynu Objednávateľa v Druhej notárskej zápisnici. Prvá notárska zápisnica neuvádza výšku Ceny Objednávateľa, výšku Odmeny Poskytovateľa ani podiel prípadného ďalšieho Poskytovateľa.`,
            isDeferred
              ? `b) Druhá notárska zápisnica (medzi Poskytovateľom a Objednávateľom): je samostatnou neverejnou listinou viazanou zákonnou mlčanlivosťou Notára (§ 39 Notárskeho poriadku), ktorej obsah ani rovnopis sa Kupujúcemu nesprístupňujú. Výslovne nadväzuje na Prvú notársku zápisnicu a na Cenové odporúčanie Poskytovateľa podľa Článku III ods. 3.2; neodvolateľne upravuje rozdelenie zloženej konečnej Kúpnej ceny tak, že po splnení zhodných podmienok Hlavnej zmluvy Notár vyplatí priamo: (i) sumu zodpovedajúcu Cene Objednávateľa (${formatEUR(calc.clientNetReceipt)}) na bankový účet Objednávateľa a (ii) celú zvyšnú časť zloženej konečnej Kúpnej ceny predstavujúcu Odmenu Poskytovateľa${data.includeModelExamples ? ` (modelovo ${formatEUR(calc.providerTotalInvoice)})` : ''} na bankový účet Poskytovateľa.`
              : `b) Druhá notárska zápisnica (medzi Poskytovateľom a Objednávateľom): je samostatnou neverejnou listinou viazanou zákonnou mlčanlivosťou Notára (§ 39 Notárskeho poriadku), ktorej obsah ani rovnopis sa Kupujúcemu nesprístupňujú. Výslovne nadväzuje na Prvú notársku zápisnicu a neodvolateľne upravuje rozdelenie zloženej Kúpnej ceny a platobné pokyny pre Notára tak, že po splnení zhodných podmienok Hlavnej zmluvy Notár vyplatí priamo: (i) sumu zodpovedajúcu Cene Objednávateľa (${formatEUR(calc.clientNetReceipt)}) na bankový účet Objednávateľa a (ii) sumu zodpovedajúcu Odmene Poskytovateľa (${formatEUR(calc.providerTotalInvoice)}) na bankový účet Poskytovateľa.`,
          ],
        },
        ...(data.includeCoProviderOption
          ? [
              {
                code: '5.3.',
                text: `Voliteľné určenie ďalšej obchodnej spoločnosti (ďalšieho Poskytovateľa) v Druhej notárskej zápisnici: Pred vyhotovením notárskych zápisníc je Poskytovateľ oprávnený označiť jednu alebo viacero ďalších obchodných spoločností (najmä s.r.o.) ako ďalšieho Poskytovateľa, ktorý sa na realizácii akvizičnej spolupráce spolupodieľa. Konkrétna identifikácia ďalšieho Poskytovateľa (obchodné meno, IČO, IBAN) a presné rozdelenie celkovej Odmeny medzi pôvodného Poskytovateľa a prípadných ďalších Poskytovateľov sa určia až priamo v Druhej notárskej zápisnici za splnenia týchto podmienok:`,
                subitems: [
                  'a) rozdelenie Odmeny nesmie navýšiť Cenu Objednávateľa ani celkovú sumu Odmeny platenú z notárskej úschovy; Objednávateľovi nevzniká voči ďalším Poskytovateľom žiadny záväzok nad rámec celkovej Odmeny,',
                  'b) ďalší Poskytovateľ disponuje príslušným podnikateľským oprávnením (voľná živnosť), pristúpi k Druhej notárskej zápisnici ako oprávnený príjemca svojho podielu (s vlastným IBAN) a vystaví Objednávateľovi samostatnú faktúru na svoj podiel podľa platných predpisov o DPH,',
                  'c) žiadne doplnenie ani zmena ďalšieho Poskytovateľa nemôže prebehnúť bez predchádzajúceho písomného súhlasu pôvodného Poskytovateľa; výplatou určených podielov všetkým Poskytovateľom z notárskej úschovy je celý záväzok Objednávateľa na úhradu Odmeny riadne splnený.',
                ],
              },
            ]
          : []),
        {
          code: data.includeCoProviderOption ? '5.4.' : '5.3.',
          text: `Neodvolateľnosť a krížová podmienka (Simultaneous Release): Objednávateľ podpisom tejto Zmluvy udeľuje súhlas s tým, aby obe notárske zápisnice obsahovali zhodné podmienky pre vydanie prostriedkov a doložku, podľa ktorej Objednávateľ nemôže jednostranne zmeniť alebo odvolať výplatné inštrukcie smerujúce k úhrade Odmeny Poskytovateľovi (resp. viacerým Poskytovateľom) bez predchádzajúceho písomného súhlasu pôvodného Poskytovateľa s úradne osvedčeným podpisom.`,
        },
        {
          code: data.includeCoProviderOption ? '5.5.' : '5.4.',
          text: `Notár poukáže príslušné finančné prostriedky z úschovy všetkým oprávneným stranám najneskôr do ${data.escrowReleaseDays} pracovných dní odo dňa preukázania splnenia všetkých podmienok určených v notárskych zápisniciach. Druhá notárska zápisnica (o rozdelení Kúpnej ceny a Odmene) sa podpisuje najneskôr v ten istý deň ako Prvá notárska zápisnica, alebo ešte pred podpisom Hlavnej zmluvy a Prvej notárskej zápisnice; Objednávateľ sa zaväzuje nepodpísať Hlavnú zmluvu ani Prvú notársku zápisnicu skôr, než bude riadne podpísaná Druhá notárska zápisnica.`,
        },
        {
          code: data.includeCoProviderOption ? '5.6.' : '5.5.',
          text:
            data.notaryFeePaidBy === 'buyer_first_provider_second'
              ? `Odmenu Notára a hotové výdavky spojené s vyhotovením notárskych zápisníc a zriadením úschovy znášajú účastníci nasledovne: ${getNotaryFeePayerLabel(data.notaryFeePaidBy)}. Prípadné dodatočné individuálne úkony mimo základnej úschovy hradí tá strana, ktorá ich vyžiadala.`
              : `Odmenu Notára a hotové výdavky spojené so zriadením notárskej úschovy znáša: ${getNotaryFeePayerLabel(data.notaryFeePaidBy)}. Ak sa takto nedohodne, každá strana hradí poplatok za vyhotovenie tej notárskej zápisnice, ktorej je zmluvnou stranou, pokiaľ ide o úkony presahujúce základnú úschovu.`,
        },
        {
          code: data.includeCoProviderOption ? '5.7.' : '5.6.',
          text: anyPenalty
            ? `V prípade, že dôjde k nesplneniu odkladacích podmienok Hlavnej zmluvy bez zavinenia Objednávateľa (napr. zamietnutie vkladu nie z viny Objednávateľa) a prostriedky sa podľa Prvej notárskej zápisnice vrátia Kupujúcemu, nárok na Odmenu za takto nezrealizovanú transakciu nevzniká. Tým nie je dotknutý nárok na zmluvnú pokutu a náhradu škody podľa Článku VII, ak transakcia zlyhala pre úmyselné konanie alebo porušenie Zmluvy zo strany Objednávateľa.`
            : `V prípade, že dôjde k nesplneniu odkladacích podmienok Hlavnej zmluvy bez zavinenia Objednávateľa (napr. zamietnutie vkladu nie z viny Objednávateľa) a prostriedky sa podľa Prvej notárskej zápisnice vrátia Kupujúcemu, nárok na Odmenu za takto nezrealizovanú transakciu nevzniká. Tým nie je dotknutý nárok na náhradu škody (vrátane ušlej Odmeny) podľa Článku VII, ak transakcia zlyhala pre úmyselné konanie alebo porušenie Zmluvy zo strany Objednávateľa.`,
        },
      ],
      lawyerNote: {
        heading: data.includeCoProviderOption
          ? '2 zápisnice + delenie Odmeny pre ďalšiu s.r.o.'
          : 'Kritické odporúčanie k 2 zápisniciam u notára',
        body: data.includeCoProviderOption
          ? 'Pri zapojení ďalšej s.r.o. ako ďalšieho Poskytovateľa v Druhej zápisnici dbajte na tri veci: (1) každá s.r.o. musí mať voľnú živnosť a fakturovať svoj podiel samostatne (inak hrozí daňové riziko pri kontrole nákladu Objednávateľa), (2) súčet podielov presne rovná celkovej Odmene, (3) 1. zápisnica musí odkazovať na rozdelenie podľa 2. zápisnice.'
          : 'Slovenskí notári sú viazaní § 70–74 Notárskeho poriadku: zložené peniaze z úschovy môžu vydať len tomu, kto je v zápisnici o zložení označený ako oprávnený príjemca. Preto musí aj Prvá zápisnica obsahovať priamy odkaz na rozdelenie peňazí podľa Druhej zápisnice.',
        riskLevel: 'critical',
      },
    },
    {
      number: 'Článok VI',
      title: data.includeStrictNonCompete
        ? 'Prísna konkurenčná doložka, zákaz obchádzania a ochrana pred priamym obchodom'
        : 'Zákaz obchádzania a ochrana pred priamym obchodom',
      clauses: (() => {
        const list: RawContractArticle['clauses'] = [
          {
            code: '',
            text: `Ochranné obdobie: Záväzok ochrany predstaveného Kupujúceho, prísny zákaz jeho obídenia a nárok Poskytovateľa na Odmenu trvajú počas celej doby trvania tejto Zmluvy a po dobu ${data.protectionMonths} mesiacov odo dňa jej skončenia alebo odo dňa Okamihu registrácie príslušného Kupujúceho podľa Článku IV, podľa toho, čo nastane neskôr (ďalej len „Ochranné obdobie“).`,
          },
          {
            code: '',
            text: `Prísny zákaz priameho obchodu a obchádzania (Anti-circumvention): Objednávateľ sa zaväzuje, že počas Ochranného obdobia neuzatvorí priamo ani prostredníctvom tretej osoby Hlavnú zmluvu ani inú právne či ekonomicky porovnateľnú dohodu (vrátane zmluvy o budúcej zmluve, rezervačnej zmluvy, zmluvy o pôžičke konvertibilnej na obchodný podiel, prevodu podielu v účelovo založenej spoločnosti — SPV, záložného práva s prepadnutím zálohu, nájmu s opciou na kúpu alebo opčnej zmluvy), ktorej predmetom je priamy alebo nepriamy prevod Predmetu prevodu alebo jeho podstatnej časti na Kupujúceho, bez účasti Poskytovateľa a bez súbežného vyplatenia plnej Odmeny Poskytovateľovi cez notársku úschovu podľa Článku V.`,
          },
          {
            code: '',
            text: `Rozsah pojmu Kupujúci a vyvrátiteľná domnienka obídenia: Za Kupujúceho predstaveného Poskytovateľom sa na účely tohto Článku a Článku VII považuje nielen pôvodne oznámená osoba, ale aj akákoľvek:`,
            subitems: [
              'a) osoba ovládaná alebo ovládajúca v zmysle § 66a Obchodného zákonníka alebo osoba tvoriaca s Kupujúcim podnikateľské zoskupenie,',
              'b) blízka osoba v zmysle § 116 a § 117 zákona č. 40/1964 Zb. Občiansky zákonník,',
              'c) štatutárny orgán, prokurista, člen dozornej rady, spoločník, tichý spoločník, kľúčový zamestnanec alebo osoba konajúca v zhode s pôvodne oznámeným Kupujúcim,',
              'd) účelovo založená právnická osoba (SPV), zverenecký fond alebo investičný nástroj, ktorého konečným užívateľom výhod podľa zákona č. 297/2008 Z. z. je pôvodne oznámený Kupujúci alebo niektorá z osôb podľa písm. a) až c).',
              'V prípade, ak dôjde počas Ochranného obdobia k prevodu Predmetu prevodu na niektorú z osôb podľa písm. a) až d) mimo mechanizmu podľa Článku V, platí domnienka, že Objednávateľ úmyselne obišiel Poskytovateľa, pokiaľ Objednávateľ do 7 pracovných dní od výzvy hodnoverne nepreukáže opak.',
            ],
          },
          data.includeExclusivity
            ? {
                code: '',
                text: `Výhradnosť spolupráce: Po dobu ${data.exclusivityMonths} mesiacov odo dňa podpísania tejto Zmluvy (ďalej len „Doba výhradnosti“) sa Objednávateľ zaväzuje, že Predmet prevodu nebude ponúkať ani predávať prostredníctvom iných sprostredkovateľov, maklérov alebo tretích osôb, nebude ho sám aktívne ponúkať potenciálnym záujemcom a nebude ho zverejňovať ani inzerovať na realitných či iných verejných inzertných portáloch bez predchádzajúceho písomného súhlasu Poskytovateľa.`,
              }
            : {
                code: '',
                text: `Nevýhradnosť spolupráce: Táto Zmluva sa uzatvára ako nevýhradná. Objednávateľ je oprávnený Predmet prevodu ponúkať a predávať aj sám alebo prostredníctvom tretích osôb; tým však nie je dotknutá ochrana Kupujúcich už riadne oznámených Poskytovateľom podľa Článku IV ani nárok Poskytovateľa na Odmenu za takto predstavených Kupujúcich.`,
              },
        ];

        if (data.includeStrictNonCompete) {
          list.push({
            code: '',
            text: `Prísna konkurenčná doložka: V záujme ochrany oprávneného obchodného záujmu, akvizičného know-how a kontaktnej siete Poskytovateľa sa Objednávateľ výslovne zaväzuje, že počas celej doby trvania tejto Zmluvy a po dobu ${data.nonCompeteMonths} mesiacov po jej skončení (pokiaľ nie je Ochranné obdobie dlhšie):`,
            subitems: [
              'a) nepoverí žiadneho iného akvizičného manažéra, sprostredkovateľa, investičného poradcu ani konkurenčnú osobu vyhľadávaním alebo oslovovaním Kupujúcich už riadne zaregistrovaných Poskytovateľom podľa Článku IV,',
              'b) neposkytne kontakt, identifikačné údaje, cenovú stratégiu, investičné memorandum ani rokovacie podklady získané od Poskytovateľa žiadnej tretej osobe alebo konkurentovi Poskytovateľa,',
              'c) neuzatvorí žiadny nadväzujúci, paralelný ani dodatočný obchodný kontrakt týkajúci sa Predmetu prevodu s Kupujúcim predstaveným Poskytovateľom s cieľom vyňať transakciu alebo jej časť z režimu tejto Zmluvy,',
              'd) zdrží sa priameho či nepriameho ponúkania konkurenčných podmienok (najmä zníženej ceny bez zohľadnenia Odmeny Poskytovateľa) Kupujúcim zaregistrovaným v zmysle Článku IV.',
            ],
          });
        }

        list.push(
          {
            code: '',
            text: nonSolicitationClause,
          },
          {
            code: '',
            text: `Informačná a dôkazná povinnosť Objednávateľa: Ak má Poskytovateľ dôvodné podozrenie, že došlo k porušeniu tohto Článku, je Objednávateľ povinný na písomnú výzvu Poskytovateľa najneskôr do 10 pracovných dní predložiť písomné čestné vyhlásenie ${
              data.clientEntityType === 'fo'
                ? 'vlastnoručne podpísané Objednávateľom'
                : 'štatutárneho orgánu'
            } o tom, či a komu bol Predmet prevodu (alebo jeho časť) prevedený, spolu s kúpnou cenou a základnou identifikáciou nadobúdateľa v rozsahu potrebnom na overenie dodržania tejto Zmluvy.`,
          }
        );

        return list.map((clause, index) => ({
          ...clause,
          code: `6.${index + 1}.`,
        }));
      })(),
      lawyerNote: data.includeStrictNonCompete
        ? {
            heading: 'Právna sila konkurenčnej doložky (Non-Compete)',
            body: `Doložka je úmyselne vecne a personálne zameraná na registrovaných kupujúcich, akvizičnú sieť a Predmet prevodu (nie ako absolútny zákaz podnikania), aby bola v plnom súlade so zákonom č. 187/2021 Z. z. o ochrane hospodárskej súťaže a zásadou dobrých mravov. Vďaka tomu je v prípade sporu plne vymáhateľná na súde.`,
            riskLevel: 'critical',
          }
        : {
            heading: 'Ochrana pred obídením (Anti-circumvention)',
            body: `Konkurenčná doložka je vypnutá a v texte zmluvy sa nenachádza. Zostáva však v plnej sile ochranné obdobie, definícia prepojených osôb (SPV, rodina, KÚV) a zákaz priameho obchodu s vami oznámeným Kupujúcim mimo notárskej úschovy.`,
            riskLevel: 'protection',
          },
    },
    {
      number: 'Článok VII',
      title: anyPenalty
        ? circumventionOn
          ? 'Zmluvná pokuta za obídenie Poskytovateľa, úroky z omeškania a náhrada škody'
          : 'Zmluvné pokuty, úroky z omeškania a náhrada škody'
        : 'Následky obídenia Poskytovateľa, úroky z omeškania a náhrada škody',
      clauses: article7Clauses,
      lawyerNote: !anyPenalty
        ? {
            heading: 'Zmluva bez zmluvných pokút',
            body: `Všetky zmluvné pokuty sú vypnuté a v texte zmluvy sa nenachádzajú. V zmluve zostáva priamy nárok na vyplatenie dohodnutej Odmeny, zákonná náhrada škody a úrok z omeškania. Toto nastavenie je vhodné vtedy, keď chcete jednoduchšiu a pre predávajúceho ľahšie prijateľnú zmluvu.`,
            riskLevel: 'protection',
          }
        : {
            heading: isConsumer
              ? 'Pozor: primeranosť pokuty pri spotrebiteľovi'
              : `Aktívne zmluvné pokuty (${penaltyClauseCount})`,
            body: isConsumer
              ? `Pri FO-spotrebiteľovi súd prísnejšie skúma, či zmluvná pokuta nie je neprimeraná (§ 53 OZ). Odporúčam nastaviť pri FO miernejší násobok/percento (napr. 1× Odmena, nie extrémne minimum) a reálne túto klauzulu prejsť pred podpisom.`
              : `V texte sú zapnuté iba vami vybrané zmluvné pokuty s automatickým prečíslovaním bodov. Upozornenie: moderačné právo súdu (§ 301 OBZ) nie je možné zmluvne úplne vylúčiť, no odkaz na konkrétnu hodnotu transakcie a dobrovoľné vyhlásenie primeranosti výrazne znižuje riziko jeho zníženia.${
                  exekucnyTitulCode
                    ? ` Notárska zápisnica s priamou vykonateľnosťou (bod ${exekucnyTitulCode.replace(/\.$/, '')}) je najsilnejšia legálna páka na Slovensku.`
                    : ''
                }`,
            riskLevel: 'critical',
          },
    },
    {
      number: 'Článok VIII',
      title: 'Dôvernosť informácií, obchodné tajomstvo a ochrana osobných údajov (GDPR)',
      clauses: [
        {
          code: '8.1.',
          text: `Všetky neverejné, finančné, technické, cenové a obchodné informácie poskytnuté medzi Zmluvnými stranami v súvislosti s touto Zmluvou, najmä výška Ceny Objednávateľa, kalkulácia Odmeny Poskytovateľa a totožnosť potenciálnych Kupujúcich, sa považujú za prísne dôverné a obchodné tajomstvo v zmysle § 17 a nasl. Obchodného zákonníka.`,
        },
        {
          code: '8.2.',
          text: `Zmluvné strany sa zaväzujú chrániť dôverné informácie najmenej s takou starostlivosťou ako vlastné obchodné tajomstvo a neposkytovať ich tretím osobám s výnimkou svojich právnych, daňových poradcov a Notára viazaných zákonnou povinnosťou mlčanlivosti. Povinnosť mlčanlivosti trvá 5 rokov po ukončení tejto Zmluvy.`,
        },
        {
          code: '8.3.',
          text: `Ochrana osobných údajov: Pokiaľ oznámenie o Kupujúcom (podľa Článku IV) obsahuje osobné údaje fyzických osôb (napr. konateľov, vlastníkov), Zmluvné strany ich spracúvajú ako samostatní prevádzkovatelia v súlade s Nariadením GDPR (EÚ) 2016/679 a zákonom č. 18/2018 Z. z., a to výlučne na právnom základe plnenia predzmluvných vzťahov a oprávneného záujmu na realizácii obchodnej transakcie.`,
        },
      ],
      lawyerNote: {
        heading: 'GDPR čistota pri e-mailovom zasielaní kontaktov',
        body: 'Posielaním kontaktov fyzických osôb (napr. meno, telefón a e-mail konateľa firmy) spracúvate osobné údaje. Uvedenie statusu samostatných prevádzkovateľov šetrí potrebu uzatvárať zložitú sprostredkovateľskú zmluvu podľa čl. 28 GDPR.',
        riskLevel: 'tax',
      },
    },
    {
      number: 'Článok IX',
      title: 'Vyhlásenia a záruky Zmluvných strán',
      clauses: [
        {
          code: '9.1.',
          text:
            data.clientEntityType === 'fo'
              ? `Objednávateľ vyhlasuje a zaručuje, že ku dňu podpisu tejto Zmluvy a po celú dobu jej trvania: (a) je výlučným vlastníkom Predmetu prevodu alebo disponuje platným písomným oprávnením s ním nakladať, (b) proti nemu nie je vedené konkurzné konanie (osobný bankrot) ani exekučné konanie brániace prevodu, a (c) na Predmete prevodu neviaznu nezverejnené predkupné práva ani zákazy scudzenia.`
              : `Objednávateľ vyhlasuje a zaručuje, že ku dňu podpisu tejto Zmluvy a po celú dobu jej trvania: (a) je výlučným vlastníkom Predmetu prevodu alebo disponuje platným písomným oprávnením s ním nakladať, (b) proti nemu nie je vedené konkurzné, reštrukturalizačné ani exekučné konanie brániace prevodu, a (c) na Predmete prevodu neviaznu nezverejnené predkupné práva ani zákazy scudzenia.`,
        },
        {
          code: '9.2.',
          text: `Poskytovateľ vyhlasuje a zaručuje, že disponuje platnými podnikateľskými oprávneniami na výkon akvizičnej, poradenskej a marketingovej činnosti podľa tejto Zmluvy, nie je v úpadku a bude pri výkone svojej činnosti konať odborne, eticky a bez poškodzovania dobrého mena Objednávateľa.`,
        },
      ],
      lawyerNote: {
        heading: 'Prevencia zbytočnej práce',
        body: 'Vyhlásenie Objednávateľa o právnej bezvadnosti a vlastníctve chráni Poskytovateľa pred situáciou, keď nájde kupujúceho, dohodne cenu a následne sa ukáže, že majetok podlieha exekúcii alebo predkupnému právu spoločníka.',
        riskLevel: 'protection',
      },
    },
    {
      number: 'Článok X',
      title: 'Doba trvania a ukončenie Zmluvy',
      clauses: [
        {
          code: '10.1.',
          text: `Táto Zmluva sa uzatvára na dobu určitú ${data.contractTermMonths} mesiacov odo dňa jej podpísania oboma Zmluvnými stranami. Ak žiadna zo Zmluvných strán neoznámi písomne druhej strane najmenej 30 dní pred uplynutím tejto doby, že nemá záujem na jej predĺžení, predlžuje sa doba trvania Zmluvy automaticky vždy o ďalších 6 mesiacov.`,
        },
        {
          code: '10.2.',
          text: `Ktorákoľvek zo Zmluvných strán môže Zmluvu vypovedať bez udania dôvodu písomnou výpoveďou s výpovednou lehotou 30 dní, ktorá začína plynúť prvým dňom nasledujúcim po doručení výpovede.`,
        },
        {
          code: '10.3.',
          text: `Zmluvné strany môžu od Zmluvy odstúpiť s okamžitou účinnosťou v prípade podstatného porušenia Zmluvy druhou stranou v zmysle § 345 Obchodného zákonníka (najmä opakované neposkytnutie pravdivých podkladov, porušenie mlčanlivosti alebo konanie smerujúce k obídeniu notárskej úschovy).`,
        },
        {
          code: '10.4.',
          text: data.includePenalties
            ? `Ukončenie tejto Zmluvy akýmkoľvek spôsobom nemá vplyv na nároky na Odmenu týkajúce sa Kupujúcich riadne oznámených pred ukončením Zmluvy, ani na trvanie Ochranného obdobia (Článok VI), zmluvných pokút (Článok VII) a mlčanlivosti (Článok VIII).`
            : `Ukončenie tejto Zmluvy akýmkoľvek spôsobom nemá vplyv na nároky na Odmenu týkajúce sa Kupujúcich riadne oznámených pred ukončením Zmluvy, ani na trvanie Ochranného obdobia (Článok VI), nárokov pri obídení Poskytovateľa (Článok VII) a mlčanlivosti (Článok VIII).`,
        },
      ],
      lawyerNote: {
        heading: 'Prežitie ochranných klauzúl (Survival)',
        body: 'Bod 10.4 garantuje, že Objednávateľ nemôže „vypovedať zmluvu deň pred podpisom u notára“ a vyhnúť sa tak výplate Odmeny. Všetky ochrany bežia ďalej po celé Ochranné obdobie.',
        riskLevel: 'critical',
      },
    },
    {
      number: 'Článok XI',
      title: 'Doručovanie a elektronická komunikácia',
      clauses: [
        {
          code: '11.1.',
          text: `Všetky oznámenia, výzvy a iné podania podľa tejto Zmluvy sa vyhotovujú v slovenskom jazyku a doručujú sa písomne na adresy sídiel alebo trvalého pobytu uvedené v záhlaví alebo elektronicky na nasledujúce určené e-mailové adresy: Objednávateľ — ${data.notificationEmailClient}; Poskytovateľ — ${data.notificationEmailProvider}.`,
        },
        {
          code: '11.2.',
          text: `Elektronická pošta odoslaná na určenú adresu druhej strany sa považuje za doručenú dňom jej odoslania, ak odosielateľ neobdrží automatické oznámenie o nedoručení. Zmenu e-mailovej alebo poštovej adresy sú Zmluvné strany povinné oznámiť druhej strane bez zbytočného odkladu.`,
        },
        {
          code: '11.3.',
          text: `Pre právne úkony smerujúce k zmene Ceny Objednávateľa, zmene tejto Zmluvy, odstúpeniu od Zmluvy a vzdaniu sa nároku na Odmenu sa vyžaduje písomná forma podpísaná ${
            data.clientEntityType === 'fo'
              ? 'Objednávateľom a štatutárnym orgánom Poskytovateľa'
              : 'štatutárnym orgánom oboch strán'
          } (alebo dokument podpísaný kvalifikovaným elektronickým podpisom — KEP).`,
        },
      ],
      lawyerNote: {
        heading: 'Rýchly e-mail, Príloha č. 2 vs. KEP',
        body: 'Bežná registrácia záujemcov prebieha operatívne e-mailom alebo písomným potvrdením o prevzatí odovzdanej Prílohy č. 2, zatiaľ čo zásadné zmeny ceny či dodatky vyžadujú písomný podpis oboch strán alebo kvalifikovaný e-podpis (KEP).',
        riskLevel: 'protection',
      },
    },
    {
      number: 'Článok XII',
      title: 'Rozhodné právo, riešenie sporov a záverečné ustanovenia',
      clauses: [
        {
          code: '12.1.',
          text: `Táto Zmluva a všetky právne vzťahy z nej vyplývajúce sa riadia právnym poriadkom Slovenskej republiky, najmä príslušnými ustanoveniami Obchodného zákonníka a subsidiárne Občianskeho zákonníka.`,
        },
        {
          code: '12.2.',
          text: disputeClause,
        },
        {
          code: '12.3.',
          text: `Salvátorská klauzula: Ak sa niektoré ustanovenie tejto Zmluvy stane neplatným, neúčinným alebo nevykonateľným, nemá to vplyv na platnosť a účinnosť ostatných ustanovení Zmluvy. Zmluvné strany sa zaväzujú bezodkladne nahradiť takéto ustanovenie novým ustanovením, ktoré sa čo najviac blíži ekonomickému účelu pôvodného ustanovenia.`,
        },
        {
          code: '12.4.',
          text: `Táto Zmluva môže byť menená alebo dopĺňaná výlučne formou písomných, postupne číslovaných dodatkov podpísaných oboma Zmluvnými stranami. Neoddeliteľnou súčasťou tejto Zmluvy sú nasledujúce prílohy: Príloha č. 1 — Špecifikácia Predmetu prevodu a cenový list; Príloha č. 2 — Evidenčný list oznámeného Kupujúceho; Príloha č. 3 — Rámcové podmienky dvoch notárskych zápisníc${
            isConsumer
              ? '; Príloha č. 4 — Predzmluvné informácie, poučenie o odstúpení spotrebiteľa a vzorový formulár (zákon č. 108/2024 Z. z.)'
              : ''
          }.`,
        },
        {
          code: '12.5.',
          text: `Táto Zmluva je vyhotovená v dvoch (2) rovnopisoch s platnosťou originálu, pričom každá Zmluvná strana obdrží jeden (1) rovnopis (prípadne v elektronickej podobe s kvalifikovanými elektronickými podpismi). Zmluvné strany vyhlasujú, že si Zmluvu pozorne prečítali, jej obsahu porozumeli, vyjadruje ich slobodnú a vážnu vôľu a na znak súhlasu ju podpisujú.`,
        },
      ],
      lawyerNote: {
        heading: isConsumer && data.disputeForum === 'arbitration'
          ? 'Spotrebiteľ: všeobecné súdy namiesto arbitráže'
          : 'Záverečná istota',
        body: isConsumer && data.disputeForum === 'arbitration'
          ? 'Keďže je aktívny spotrebiteľský režim, do bodu 12.2 boli automaticky vložené všeobecné súdy SR (obchodná rozhodcovská doložka by bola pri spotrebiteľovi neplatná podľa zák. č. 335/2014 Z. z.).'
          : 'Zmluva obsahuje salvátorskú klauzulu a explicitný zoznam príloh. Pred ostrým podpisom odporúčam nechať doplniť identifikáciu Predmetu prevodu a zosúladiť text Druhej notárskej zápisnice priamo s vybraným slovenským notárom.',
        riskLevel: 'protection',
      },
    },
    ...(isConsumer
      ? [
          {
            number: 'Článok XIII',
            title: 'Ochrana spotrebiteľa, poučenie o odstúpení a individuálne dojednanie (zákon č. 108/2024 Z. z.)',
            clauses: [
              {
                code: '13.1.',
                text: `Predzmluvné informácie: Poskytovateľ (${data.provider.name}, IČO: ${data.provider.ico}, e-mail na reklamácie a podnety: ${data.notificationEmailProvider}) pred uzatvorením Zmluvy poskytol Objednávateľovi ako spotrebiteľovi jasné informácie o hlavných vlastnostiach služby, spôsobe výpočtu Odmeny (kladný rozdiel Kúpnej ceny a Ceny Objednávateľa, bez akýchkoľvek zálohových platieb vopred), dobe trvania a výpovedi Zmluvy, orgáne dozoru (Slovenská obchodná inšpekcia — SOI, www.soi.sk) a možnosti obrátiť sa na subjekt alternatívneho riešenia spotrebiteľských sporov (ARS) podľa zákona č. 391/2015 Z. z.`,
              },
              {
                code: '13.2.',
                text:
                  data.consumerContractChannel === 'distance_or_off_premises'
                    ? `Právo spotrebiteľa na odstúpenie od Zmluvy do 14 dní: Keďže táto Zmluva sa uzatvára na diaľku alebo mimo prevádzkových priestorov Poskytovateľa, má Objednávateľ právo odstúpiť od Zmluvy bez uvedenia dôvodu v lehote 14 dní odo dňa jej uzatvorenia podľa § 20 zákona č. 108/2024 Z. z. (aj prostredníctvom vzorového formulára v Prílohe č. 4). Ak Objednávateľ výslovne požiada Poskytovateľa o začatie poskytovania služieb pred uplynutím tejto 14-dňovej lehoty (podľa Prílohy č. 4), berie na vedomie, že po úplnom poskytnutí služby stráca právo na odstúpenie od Zmluvy (§ 19 ods. 1 písm. a) zákona č. 108/2024 Z. z.).`
                    : `Spôsob uzatvorenia Zmluvy: Zmluvné strany potvrdzujú, že táto Zmluva bola uzatvorená osobne v prevádzkových priestoroch Poskytovateľa. Zákonné 14-dňové právo na odstúpenie od zmluvy uzatvorenej na diaľku preto nevzniká; Objednávateľ však môže Zmluvu kedykoľvek ukončiť výpoveďou podľa Článku X ods. 10.2 bez poplatkov.`,
              },
              {
                code: '13.3.',
                text: `Individuálne dojednanie: Zmluvné strany výslovne potvrdzujú, že kľúčové ustanovenia tejto Zmluvy — najmä výška Ceny Objednávateľa, vzorec výpočtu Odmeny, mechanizmus dvoch notárskych zápisníc${
                  anyPenalty
                    ? ', dĺžka Ochranného obdobia a zmluvné pokuty podľa Článku VII'
                    : ' a dĺžka Ochranného obdobia'
                } — neboli Objednávateľovi jednostranne vnútené ako formulárová podmienka, ale boli pred podpisom jednotlivo prerokované a individuálne dojednané, pričom Objednávateľ mal reálnu možnosť navrhnúť ich úpravu (§ 53 Občianskeho zákonníka).`,
              },
              {
                code: '13.4.',
                text: `Reklamácie a sťažnosti: Objednávateľ môže uplatniť akúkoľvek reklamáciu alebo sťažnosť písomne na sídlo Poskytovateľa alebo e-mailom na adresu ${data.notificationEmailProvider}. Poskytovateľ vybaví podnet bez zbytočného odkladu, najneskôr do 30 dní od jeho doručenia.`,
              },
            ],
            lawyerNote: {
              heading: 'Súlad so zákonom č. 108/2024 Z. z.',
              body:
                data.consumerContractChannel === 'distance_or_off_premises'
                  ? 'Podpísaním žiadosti v Prílohe č. 4 (začať plniť ihneď) sa vyhnete tomu, že vám FO odstúpi bez úhrady po nájdení kupujúceho. Bez poučenia o 14 dňoch by sa lehota na odstúpenie predĺžila až na 12 mesiacov!'
                  : 'Pri podpise priamo v kancelárii Poskytovateľa nevzniká 14-dňové právo na odstúpenie, no predzmluvné informácie, SOI/ARS a potvrdenie individuálneho dojednania (§ 53 OZ) vás chránia aj tak.',
              riskLevel: 'critical' as const,
            },
          },
        ]
      : []),
  ];
}
