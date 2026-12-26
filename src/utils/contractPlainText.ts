import type { ContractData, EscrowCalculation } from '../types/contract';
import { buildContractArticles } from '../data/contractContent';
import { getClientSignerText } from '../data/defaultContract';

export function buildContractPlainText(
  data: ContractData,
  calc: EscrowCalculation
): string {
  const articles = buildContractArticles(data, calc);
  const lines: string[] = [];

  lines.push('ZMLUVA O OBCHODNEJ A AKVIZIČNEJ SPOLUPRÁCI');
  lines.push(
    data.clientEntityType === 'fo'
      ? 'uzatvorená podľa § 269 ods. 2 v spojení s § 262 ods. 1 zákona č. 513/1991 Zb. Obchodný zákonník'
      : 'uzatvorená podľa § 269 ods. 2 zákona č. 513/1991 Zb. Obchodný zákonník'
  );
  lines.push(`Číslo zmluvy: ${data.contractNumber}`);
  lines.push('');
  lines.push('ZMLUVNÉ STRANY:');
  lines.push('');
  if (data.clientEntityType === 'fo') {
    lines.push('1. OBJEDNÁVATEĽ (fyzická osoba):');
    lines.push(`Meno a priezvisko: ${data.client.name}`);
    lines.push(`Trvalý pobyt: ${data.client.seat}`);
    lines.push(`Dátum narodenia: ${data.clientBirthDate}`);
    lines.push('Status DPH: nie je platiteľom DPH');
  } else {
    lines.push('1. OBJEDNÁVATEĽ (s.r.o.):');
    lines.push(`Obchodné meno: ${data.client.name}`);
    lines.push(`Sídlo: ${data.client.seat}`);
    lines.push(
      `IČO: ${data.client.ico} | DIČ: ${data.client.dic} | IČ DPH: ${
        data.clientIsVatPayer ? data.client.icdph : 'nie je platiteľom DPH'
      }`
    );
    lines.push(`Registrácia: ${data.client.register}`);
    lines.push(`Zastúpený: ${data.client.representative}`);
  }
  lines.push(`E-mail: ${data.client.email} | Tel.: ${data.client.phone}`);
  lines.push(`Bankové spojenie: ${data.client.bank}, IBAN: ${data.client.iban}`);
  lines.push('(ďalej len „Objednávateľ“)');
  lines.push('');
  lines.push('a');
  lines.push('');
  lines.push('2. POSKYTOVATEĽ (Akvizičný manažér):');
  lines.push(`Obchodné meno / Meno: ${data.provider.name}`);
  lines.push(`Sídlo / Adresa: ${data.provider.seat}`);
  lines.push(
    `IČO: ${data.provider.ico} | DIČ: ${data.provider.dic} | IČ DPH: ${data.provider.icdph}`
  );
  lines.push(`Registrácia: ${data.provider.register}`);
  lines.push(`Zastúpený: ${data.provider.representative}`);
  lines.push(`E-mail: ${data.provider.email} | Tel.: ${data.provider.phone}`);
  lines.push(`Bankové spojenie: ${data.provider.bank}, IBAN: ${data.provider.iban}`);
  lines.push('(ďalej len „Poskytovateľ“)');
  lines.push('');
  lines.push('────────────────────────────────────────────────────────');
  lines.push('');

  for (const article of articles) {
    lines.push(`${article.number}: ${article.title}`);
    lines.push('');
    for (const clause of article.clauses) {
      lines.push(`${clause.code} ${clause.text}`);
      if (clause.subitems && clause.subitems.length > 0) {
        for (const sub of clause.subitems) {
          lines.push(`   ${sub}`);
        }
      }
      lines.push('');
    }
  }

  lines.push('────────────────────────────────────────────────────────');
  lines.push(`V ${data.placeOfSigning}, dňa ${data.dateOfSigning}`);
  lines.push('');
  lines.push('Za Objednávateľa: ___________________________');
  lines.push(`${getClientSignerText(data)}`);
  lines.push('');
  lines.push('Za Poskytovateľa: ___________________________');
  lines.push(`${data.provider.representative}`);

  return lines.join('\n');
}
