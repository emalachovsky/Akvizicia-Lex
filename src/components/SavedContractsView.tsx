import { useMemo, useRef, useState } from 'react';
import type { ContractData, SavedContract } from '../types/contract';
import {
  formatEUR,
  isConsumerModeActive,
  TRANSACTION_CATEGORY_LABELS,
} from '../data/defaultContract';
import {
  exportAllContractsJson,
  exportSingleContractJson,
  formatSavedDate,
  suggestContractName,
} from '../utils/savedContracts';
import {
  BookmarkPlus,
  Check,
  Copy,
  Download,
  FilePlus2,
  FolderOpen,
  Pencil,
  Save,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';

interface SavedContractsViewProps {
  contracts: SavedContract[];
  activeContractId: string | null;
  currentData: ContractData;
  isCurrentDirty: boolean;
  onSaveAsNew: (name: string) => void;
  onUpdateActive: () => void;
  onLoadContract: (id: string) => void;
  onRenameContract: (id: string, nextName: string) => void;
  onDuplicateContract: (id: string) => void;
  onDeleteContract: (id: string) => void;
  onCreateBlank: () => void;
  onImportJsonText: (text: string) => void;
  onNotify: (msg: string) => void;
}

export function SavedContractsView({
  contracts,
  activeContractId,
  currentData,
  isCurrentDirty,
  onSaveAsNew,
  onUpdateActive,
  onLoadContract,
  onRenameContract,
  onDuplicateContract,
  onDeleteContract,
  onCreateBlank,
  onImportJsonText,
  onNotify,
}: SavedContractsViewProps) {
  const [newName, setNewName] = useState(() => suggestContractName(currentData));
  const [searchQuery, setSearchQuery] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const activeContract = useMemo(
    () => contracts.find((c) => c.id === activeContractId) ?? null,
    [contracts, activeContractId]
  );

  const sortedAndFiltered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const sorted = [...contracts].sort(
      (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
    );
    if (!q) return sorted;
    return sorted.filter((item) => {
      const category =
        TRANSACTION_CATEGORY_LABELS[item.data.transactionCategory] ?? '';
      return (
        item.name.toLowerCase().includes(q) ||
        item.data.contractNumber.toLowerCase().includes(q) ||
        item.data.client.name.toLowerCase().includes(q) ||
        category.toLowerCase().includes(q)
      );
    });
  }, [contracts, searchQuery]);

  const handleSaveNewSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newName.trim();
    if (!trimmed) {
      onNotify('Zadajte prosím názov zmluvy.');
      return;
    }
    onSaveAsNew(trimmed);
    setNewName('');
  };

  const handleStartRename = (contract: SavedContract) => {
    setEditingId(contract.id);
    setEditingName(contract.name);
    setConfirmDeleteId(null);
  };

  const handleConfirmRename = (id: string) => {
    const trimmed = editingName.trim();
    if (!trimmed) {
      onNotify('Názov zmluvy nemôže byť prázdny.');
      return;
    }
    onRenameContract(id, trimmed);
    setEditingId(null);
    setEditingName('');
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      onImportJsonText(text);
    } catch {
      onNotify('Nepodarilo sa prečítať vybraný súbor.');
    }
  };

  const currentTypeLabel = (data: ContractData) => {
    if (data.clientEntityType === 'fo') {
      return isConsumerModeActive(data) ? 'FO · spotrebiteľ' : 'FO';
    }
    return 's.r.o.';
  };

  const currentPriceLabel = (data: ContractData) => {
    if (data.pricingMode === 'deferred_recommendation') {
      return `Odložená (${data.priceRecommendationNoticeDays} d.)`;
    }
    return formatEUR(data.offeredPurchasePrice);
  };

  return (
    <div className="mx-auto max-w-[1200px] px-6 py-10 lg:px-10">
      {/* Header */}
      <div className="mb-8 flex flex-col justify-between gap-4 border-b border-[#DFD9CE] pb-6 md:flex-row md:items-end">
        <div>
          <p className="mb-2 text-[12px] font-medium uppercase tracking-[0.12em] text-[#78350F]">
            Archív návrhov
          </p>
          <h1 className="font-display text-3xl font-semibold tracking-tight text-[#1C1917] sm:text-4xl">
            Uložené zmluvy
          </h1>
          <p className="mt-2 max-w-2xl text-[14.5px] leading-relaxed text-[#57534E]">
            Odložte si nastavené parametre a vlastné úpravy textu pod vlastným názvom, aby ste sa k zmluve mohli kedykoľvek vrátiť. Všetko sa ukladá priamo v pamäti vášho prehliadača a funguje aj offline.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onCreateBlank}
            className="inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-md border border-[#D4CCC0] bg-white px-3.5 py-2 text-[13px] font-medium text-[#1C1917] transition-colors hover:bg-[#F2EEE7]"
          >
            <FilePlus2 className="h-4 w-4 text-[#1E3A5F]" aria-hidden="true" />
            <span>Nová čistá zmluva</span>
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-md border border-[#D4CCC0] bg-white px-3.5 py-2 text-[13px] font-medium text-[#1C1917] transition-colors hover:bg-[#F2EEE7]"
          >
            <Upload className="h-4 w-4 text-[#57534E]" aria-hidden="true" />
            <span>Importovať (.json)</span>
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleFileChange}
            className="hidden"
          />

          <button
            type="button"
            disabled={contracts.length === 0}
            onClick={() => {
              exportAllContractsJson(contracts);
              onNotify('Záloha všetkých uložených zmlúv (.json) bola stiahnutá.');
            }}
            className="inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-md border border-[#1E3A5F]/35 bg-white px-3.5 py-2 text-[13px] font-medium text-[#1E3A5F] transition-colors hover:bg-[#1E3A5F]/6 disabled:cursor-not-allowed disabled:opacity-45"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            <span>Zálohovať všetky (.json)</span>
          </button>
        </div>
      </div>

      {/* Save Current Draft Box */}
      <section className="mb-10 rounded-lg border border-[#DFD9CE] bg-[#F2EEE7]/70 p-6">
        <div className="mb-4 flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
          <div>
            <h2 className="font-display text-xl font-semibold text-[#1C1917]">
              {activeContract
                ? `Práve rozpracovaná: ${activeContract.name}`
                : 'Uložiť aktuálne rozpracovanú zmluvu'}
            </h2>
            <p className="mt-1 text-[13px] text-[#57534E]">
              {activeContract ? (
                isCurrentDirty ? (
                  <span className="font-medium text-[#78350F]">
                    Máte neuložené zmeny oproti poslednej uloženej verzii.
                  </span>
                ) : (
                  'Všetky zmeny zodpovedajú uloženej verzii.'
                )
              ) : (
                `Aktuálne číslo zmluvy: ${currentData.contractNumber} · ${TRANSACTION_CATEGORY_LABELS[currentData.transactionCategory]} · ${currentTypeLabel(currentData)}`
              )}
            </p>
          </div>

          {activeContract && (
            <button
              type="button"
              onClick={onUpdateActive}
              disabled={!isCurrentDirty}
              className="inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-md bg-[#1E3A5F] px-4 py-2 text-[13px] font-medium text-white transition-colors hover:bg-[#152B48] disabled:cursor-not-allowed disabled:opacity-45"
            >
              <Save className="h-4 w-4" aria-hidden="true" />
              <span>Prepísať uloženú verziu</span>
            </button>
          )}
        </div>

        <form
          onSubmit={handleSaveNewSubmit}
          className="flex flex-col gap-3 sm:flex-row sm:items-center"
        >
          <div className="flex-1">
            <label htmlFor="new-contract-name" className="sr-only">
              Názov novej uloženej zmluvy
            </label>
            <input
              id="new-contract-name"
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="napr. Pozemky Senec – Ján Novák"
              className="w-full rounded-md border border-[#D4CCC0] bg-white px-3.5 py-2.5 text-[14px] text-[#1C1917] placeholder:text-[#A8A29E] focus:border-[#1E3A5F] focus:outline-none focus:ring-1 focus:ring-[#1E3A5F]"
            />
          </div>

          <button
            type="submit"
            className="inline-flex cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-md border border-[#1E3A5F] bg-white px-4 py-2.5 text-[13.5px] font-medium text-[#1E3A5F] transition-colors hover:bg-[#1E3A5F]/6"
          >
            <BookmarkPlus className="h-4 w-4" aria-hidden="true" />
            <span>
              {activeContract ? 'Uložiť ako novú kópiu' : 'Uložiť pod týmto názvom'}
            </span>
          </button>
        </form>
      </section>

      {/* Search & List Header */}
      <div className="mb-4 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <p className="text-[13.5px] font-medium text-[#44403C]">
          Počet uložených zmlúv: <span className="tabular-nums text-[#1C1917]">{contracts.length}</span>
        </p>

        {contracts.length > 0 && (
          <div className="relative w-full sm:w-80">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#A8A29E]"
              aria-hidden="true"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Hľadať podľa názvu, čísla, klienta..."
              className="w-full rounded-md border border-[#D4CCC0] bg-white py-2 pl-9 pr-3 text-[13px] text-[#1C1917] placeholder:text-[#A8A29E] focus:border-[#1E3A5F] focus:outline-none focus:ring-1 focus:ring-[#1E3A5F]"
            />
          </div>
        )}
      </div>

      {/* Saved Contracts List */}
      {contracts.length === 0 ? (
        <div className="rounded-lg border border-dashed border-[#D4CCC0] bg-white px-6 py-14 text-center">
          <p className="font-display text-xl font-semibold text-[#1C1917]">
            Zatiaľ nemáte uloženú žiadnu zmluvu
          </p>
          <p className="mx-auto mt-2 max-w-md text-[14px] leading-relaxed text-[#57534E]">
            Vyššie zadajte názov (napríklad podľa lokality alebo mena klienta) a kliknite na „Uložiť pod týmto názvom“, alebo importujte zálohu v tvare <span className="font-medium">.json</span>.
          </p>
        </div>
      ) : sortedAndFiltered.length === 0 ? (
        <div className="rounded-lg border border-[#DFD9CE] bg-white px-6 py-10 text-center text-[14px] text-[#57534E]">
          Nenašla sa žiadna zmluva zodpovedajúca hľadaniu „{searchQuery}“.
        </div>
      ) : (
        <div className="divide-y divide-[#DFD9CE] overflow-hidden rounded-lg border border-[#DFD9CE] bg-white">
          {sortedAndFiltered.map((item) => {
            const isActive = item.id === activeContractId;
            const isEditing = editingId === item.id;
            const isConfirmDelete = confirmDeleteId === item.id;

            return (
              <div
                key={item.id}
                className={`p-5 transition-colors ${
                  isActive ? 'bg-[#1E3A5F]/[0.035]' : 'hover:bg-[#FBF9F5]'
                }`}
              >
                <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
                  <div className="min-w-0 flex-1">
                    {isEditing ? (
                      <div className="flex max-w-xl items-center gap-2">
                        <input
                          type="text"
                          value={editingName}
                          onChange={(e) => setEditingName(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              handleConfirmRename(item.id);
                            } else if (e.key === 'Escape') {
                              setEditingId(null);
                            }
                          }}
                          autoFocus
                          className="w-full rounded-md border border-[#1E3A5F] bg-white px-3 py-1.5 text-[14px] font-medium text-[#1C1917] focus:outline-none focus:ring-1 focus:ring-[#1E3A5F]"
                        />
                        <button
                          type="button"
                          onClick={() => handleConfirmRename(item.id)}
                          aria-label="Potvrdiť nový názov"
                          className="inline-flex cursor-pointer items-center justify-center rounded-md bg-[#1E3A5F] p-2 text-white hover:bg-[#152B48]"
                        >
                          <Check className="h-4 w-4" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          aria-label="Zrušiť premenovanie"
                          className="inline-flex cursor-pointer items-center justify-center rounded-md border border-[#D4CCC0] bg-white p-2 text-[#57534E] hover:bg-[#F2EEE7]"
                        >
                          <X className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </div>
                    ) : (
                      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                        <h3 className="font-display text-lg font-semibold text-[#1C1917] break-words">
                          {item.name}
                        </h3>
                        {isActive && (
                          <span className="text-[12px] font-medium text-[#1E3A5F]">
                            {isCurrentDirty ? 'Otvorená · neuložené zmeny' : 'Práve otvorená'}
                          </span>
                        )}
                      </div>
                    )}

                    <dl className="mt-2 flex flex-wrap gap-x-6 gap-y-1 text-[12.5px] text-[#57534E]">
                      <div>
                        <dt className="sr-only">Číslo zmluvy</dt>
                        <dd>
                          Č. zmluvy:{' '}
                          <span className="font-medium text-[#1C1917]">
                            {item.data.contractNumber || '—'}
                          </span>
                        </dd>
                      </div>
                      <div>
                        <dt className="sr-only">Predmet</dt>
                        <dd>{TRANSACTION_CATEGORY_LABELS[item.data.transactionCategory]}</dd>
                      </div>
                      <div>
                        <dt className="sr-only">Objednávateľ</dt>
                        <dd>{currentTypeLabel(item.data)}</dd>
                      </div>
                      <div>
                        <dt className="sr-only">Cena</dt>
                        <dd className="tabular-nums">{currentPriceLabel(item.data)}</dd>
                      </div>
                      <div>
                        <dt className="sr-only">Posledná úprava</dt>
                        <dd>Upravené: {formatSavedDate(item.updatedAt)}</dd>
                      </div>
                    </dl>
                  </div>

                  {/* Row Actions */}
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {isConfirmDelete ? (
                      <div className="flex items-center gap-2">
                        <span className="text-[12.5px] font-medium text-[#991B1B]">
                          Naozaj zmazať?
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            onDeleteContract(item.id);
                            setConfirmDeleteId(null);
                          }}
                          className="cursor-pointer rounded-md bg-[#991B1B] px-3 py-1.5 text-[12.5px] font-medium text-white hover:bg-[#7F1D1D]"
                        >
                          Áno, zmazať
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="cursor-pointer rounded-md border border-[#D4CCC0] bg-white px-3 py-1.5 text-[12.5px] font-medium text-[#44403C] hover:bg-[#F2EEE7]"
                        >
                          Nie
                        </button>
                      </div>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => onLoadContract(item.id)}
                          className="inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-md bg-[#1E3A5F] px-3.5 py-2 text-[12.5px] font-medium text-white transition-colors hover:bg-[#152B48]"
                        >
                          <FolderOpen className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Načítať a upraviť</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleStartRename(item)}
                          title="Premenovať"
                          className="inline-flex cursor-pointer items-center gap-1 whitespace-nowrap rounded-md border border-[#D4CCC0] bg-white px-2.5 py-2 text-[12.5px] font-medium text-[#44403C] transition-colors hover:bg-[#F2EEE7]"
                        >
                          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                          <span className="hidden sm:inline">Premenovať</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => onDuplicateContract(item.id)}
                          title="Vytvoriť kópiu"
                          className="inline-flex cursor-pointer items-center gap-1 whitespace-nowrap rounded-md border border-[#D4CCC0] bg-white px-2.5 py-2 text-[12.5px] font-medium text-[#44403C] transition-colors hover:bg-[#F2EEE7]"
                        >
                          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                          <span className="hidden sm:inline">Kópia</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            exportSingleContractJson(item);
                            onNotify(`Zmluva „${item.name}“ bola exportovaná do súboru .json.`);
                          }}
                          title="Exportovať zmluvu do súboru .json"
                          className="inline-flex cursor-pointer items-center justify-center rounded-md border border-[#D4CCC0] bg-white p-2 text-[#44403C] transition-colors hover:bg-[#F2EEE7]"
                        >
                          <Download className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setEditingId(null);
                            setConfirmDeleteId(item.id);
                          }}
                          title="Zmazať uloženú zmluvu"
                          className="inline-flex cursor-pointer items-center justify-center rounded-md border border-[#D4CCC0] bg-white p-2 text-[#7F1D1D] transition-colors hover:border-[#FCA5A5] hover:bg-[#FEF2F2]"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Honest Storage Note */}
      <p className="mt-8 border-t border-[#DFD9CE] pt-5 text-[12.5px] leading-relaxed text-[#78716C]">
        Poznámka k ukladaniu: Zoznam uložených zmlúv je uložený lokálne v tomto prehliadači (údaje nikam neposielame). Ak zmluvy používate na viacerých počítačoch alebo si chcete urobiť bezpečnú zálohu pred vymazaním histórie prehliadača, stiahnite si zálohu tlačidlom <strong className="font-medium text-[#57534E]">Zálohovať všetky (.json)</strong>.
      </p>
    </div>
  );
}
