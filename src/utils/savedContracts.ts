import type { ContractData, SavedContract } from '../types/contract';
import { DEFAULT_CONTRACT_DATA } from '../data/defaultContract';

export const DRAFT_STORAGE_KEY = 'akvizicialex_contract_v2';
export const SAVED_LIST_STORAGE_KEY = 'akvizicialex_saved_contracts_v1';
export const ACTIVE_CONTRACT_ID_KEY = 'akvizicialex_active_contract_id_v1';

function safeNumber(value: unknown, fallback: number): number {
  const num = Number(value);
  return Number.isFinite(num) && value !== null && value !== '' ? num : fallback;
}

export function normalizeContractData(raw: Partial<ContractData> | undefined): ContractData {
  const parsed = raw ?? {};
  const d = DEFAULT_CONTRACT_DATA;
  return {
    ...d,
    ...parsed,
    clientBasePrice: safeNumber(parsed.clientBasePrice, d.clientBasePrice),
    offeredPurchasePrice: safeNumber(parsed.offeredPurchasePrice, d.offeredPurchasePrice),
    vatRate: safeNumber(parsed.vatRate, d.vatRate),
    priceRecommendationNoticeDays: safeNumber(
      parsed.priceRecommendationNoticeDays,
      d.priceRecommendationNoticeDays
    ),
    protectionMonths: safeNumber(parsed.protectionMonths, d.protectionMonths),
    nonCompeteMonths: safeNumber(parsed.nonCompeteMonths, d.nonCompeteMonths),
    priorContactProofDays: safeNumber(
      parsed.priorContactProofDays,
      d.priorContactProofDays
    ),
    penaltyPercent: safeNumber(parsed.penaltyPercent, d.penaltyPercent),
    penaltyMinEUR: safeNumber(parsed.penaltyMinEUR, d.penaltyMinEUR),
    circumventionFeeMultiplier: safeNumber(
      parsed.circumventionFeeMultiplier,
      d.circumventionFeeMultiplier
    ),
    nonCompetePenaltyEUR: safeNumber(parsed.nonCompetePenaltyEUR, d.nonCompetePenaltyEUR),
    confidentialityPenaltyEUR: safeNumber(
      parsed.confidentialityPenaltyEUR,
      d.confidentialityPenaltyEUR
    ),
    escrowReleaseDays: safeNumber(parsed.escrowReleaseDays, d.escrowReleaseDays),
    contractTermMonths: safeNumber(parsed.contractTermMonths, d.contractTermMonths),
    coProviderSharePercent: safeNumber(
      parsed.coProviderSharePercent,
      d.coProviderSharePercent
    ),
    sampleBuyerOfferPrice: safeNumber(
      parsed.sampleBuyerOfferPrice,
      d.sampleBuyerOfferPrice
    ),
    includeExclusivity:
      typeof parsed.includeExclusivity === 'boolean'
        ? parsed.includeExclusivity
        : d.includeExclusivity,
    exclusivityMonths: safeNumber(parsed.exclusivityMonths, d.exclusivityMonths),
    includePenalties:
      typeof parsed.includePenalties === 'boolean'
        ? parsed.includePenalties
        : d.includePenalties,
    includePenaltyPercent:
      typeof parsed.includePenaltyPercent === 'boolean'
        ? parsed.includePenaltyPercent
        : d.includePenaltyPercent,
    includePenaltyMultiplier:
      typeof parsed.includePenaltyMultiplier === 'boolean'
        ? parsed.includePenaltyMultiplier
        : d.includePenaltyMultiplier,
    includePenaltyMin:
      typeof parsed.includePenaltyMin === 'boolean'
        ? parsed.includePenaltyMin
        : d.includePenaltyMin,
    includeNonCompetePenalty:
      typeof parsed.includeNonCompetePenalty === 'boolean'
        ? parsed.includeNonCompetePenalty
        : d.includeNonCompetePenalty,
    includeConfidentialityPenalty:
      typeof parsed.includeConfidentialityPenalty === 'boolean'
        ? parsed.includeConfidentialityPenalty
        : d.includeConfidentialityPenalty,
    client: { ...d.client, ...(parsed.client ?? {}) },
    provider: { ...d.provider, ...(parsed.provider ?? {}) },
    clauseOverrides: parsed.clauseOverrides ?? {},
    subitemOverrides: parsed.subitemOverrides ?? {},
    deletedClauses: Array.isArray(parsed.deletedClauses)
      ? parsed.deletedClauses
      : [],
  };
}

export function generateContractId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `zmluva-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export function suggestContractName(data: ContractData): string {
  const num = data.contractNumber?.trim();
  const clientName = data.client?.name?.trim();
  const shortClient = clientName && !clientName.startsWith('[') ? clientName : '';
  if (num && shortClient) return `${num} – ${shortClient}`;
  if (shortClient) return shortClient;
  if (num) return `Zmluva ${num}`;
  return `Zmluva ${new Date().toLocaleDateString('sk-SK')}`;
}

export function loadDraftContract(): ContractData {
  try {
    const raw = window.localStorage.getItem(DRAFT_STORAGE_KEY);
    if (!raw) return DEFAULT_CONTRACT_DATA;
    return normalizeContractData(JSON.parse(raw) as Partial<ContractData>);
  } catch {
    return DEFAULT_CONTRACT_DATA;
  }
}

export function loadSavedContracts(): SavedContract[] {
  try {
    const raw = window.localStorage.getItem(SAVED_LIST_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is SavedContract =>
          Boolean(item) &&
          typeof item === 'object' &&
          typeof item.id === 'string' &&
          typeof item.name === 'string' &&
          Boolean(item.data) &&
          typeof item.data === 'object'
      )
      .map((item) => ({
        id: item.id,
        name: item.name,
        createdAt:
          typeof item.createdAt === 'string'
            ? item.createdAt
            : new Date().toISOString(),
        updatedAt:
          typeof item.updatedAt === 'string'
            ? item.updatedAt
            : new Date().toISOString(),
        data: normalizeContractData(item.data),
      }));
  } catch {
    return [];
  }
}

export function saveContractsToStorage(list: SavedContract[]): void {
  try {
    window.localStorage.setItem(SAVED_LIST_STORAGE_KEY, JSON.stringify(list));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadActiveContractId(): string | null {
  try {
    const val = window.localStorage.getItem(ACTIVE_CONTRACT_ID_KEY);
    return val || null;
  } catch {
    return null;
  }
}

export function saveActiveContractId(id: string | null): void {
  try {
    if (id) {
      window.localStorage.setItem(ACTIVE_CONTRACT_ID_KEY, id);
    } else {
      window.localStorage.removeItem(ACTIVE_CONTRACT_ID_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

export function formatSavedDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString('sk-SK', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function sanitizeFilename(name: string): string {
  return (
    name
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-zA-Z0-9_-]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 60) || 'zmluva'
  );
}

function triggerJsonDownload(payload: unknown, filename: string): void {
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: 'application/json;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportSingleContractJson(contract: SavedContract): void {
  triggerJsonDownload(
    {
      format: 'akvizicialex-backup',
      version: 1,
      exportedAt: new Date().toISOString(),
      contracts: [contract],
    },
    `AkviziciaLex_${sanitizeFilename(contract.name)}.json`
  );
}

export function exportAllContractsJson(contracts: SavedContract[]): void {
  const stamp = new Date().toISOString().slice(0, 10);
  triggerJsonDownload(
    {
      format: 'akvizicialex-backup',
      version: 1,
      exportedAt: new Date().toISOString(),
      contracts,
    },
    `AkviziciaLex_zaloha_${stamp}.json`
  );
}

export function exportDraftJson(data: ContractData, name?: string): string {
  const resolvedName = (name && name.trim()) || suggestContractName(data);
  const now = new Date().toISOString();
  const payload: SavedContract = {
    id: generateContractId(),
    name: resolvedName,
    createdAt: now,
    updatedAt: now,
    data: normalizeContractData(data),
  };
  triggerJsonDownload(
    {
      format: 'akvizicialex-backup',
      version: 1,
      exportedAt: now,
      contracts: [payload],
    },
    `AkviziciaLex_${sanitizeFilename(resolvedName)}.json`
  );
  return resolvedName;
}

export function parseImportedContractsJson(text: string): SavedContract[] {
  const parsed = JSON.parse(text) as unknown;
  const rawItems: unknown[] = (() => {
    if (Array.isArray(parsed)) return parsed;
    if (parsed && typeof parsed === 'object') {
      const obj = parsed as Record<string, unknown>;
      if (Array.isArray(obj.contracts)) return obj.contracts;
      if (obj.data && typeof obj.data === 'object') return [obj];
      if (
        'contractNumber' in obj &&
        'client' in obj &&
        'provider' in obj
      ) {
        return [
          {
            id: generateContractId(),
            name: suggestContractName(normalizeContractData(obj as Partial<ContractData>)),
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
            data: obj,
          },
        ];
      }
    }
    return [];
  })();

  const now = new Date().toISOString();
  return rawItems
    .filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === 'object')
    .filter((item) => Boolean(item.data) && typeof item.data === 'object')
    .map((item) => {
      const normalized = normalizeContractData(item.data as Partial<ContractData>);
      const rawName = typeof item.name === 'string' ? item.name.trim() : '';
      return {
        id: generateContractId(),
        name: rawName || suggestContractName(normalized),
        createdAt: typeof item.createdAt === 'string' ? item.createdAt : now,
        updatedAt: typeof item.updatedAt === 'string' ? item.updatedAt : now,
        data: normalized,
      };
    });
}
