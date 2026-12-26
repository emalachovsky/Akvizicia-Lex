import { useEffect, useMemo, useState } from 'react';
import type { ActiveView, ContractData, SavedContract } from './types/contract';
import { calculateEscrow, DEFAULT_CONTRACT_DATA } from './data/defaultContract';
import { BUILD_FILE_TAG } from './data/buildInfo';
import { buildContractPlainText } from './utils/contractPlainText';
import {
  DRAFT_STORAGE_KEY,
  exportDraftJson,
  generateContractId,
  loadActiveContractId,
  loadDraftContract,
  loadSavedContracts,
  normalizeContractData,
  parseImportedContractsJson,
  saveActiveContractId,
  saveContractsToStorage,
} from './utils/savedContracts';
import { TopBar } from './components/TopBar';
import { ConceptView } from './components/ConceptView';
import { ContractDocumentView } from './components/ContractDocumentView';
import { AnnexesView } from './components/AnnexesView';
import { NotaryCalculatorView } from './components/NotaryCalculatorView';
import { SavedContractsView } from './components/SavedContractsView';

export default function App() {
  const [activeView, setActiveView] = useState<ActiveView>('koncept');
  const [contractData, setContractData] = useState<ContractData>(loadDraftContract);
  const [savedContracts, setSavedContracts] = useState<SavedContract[]>(loadSavedContracts);
  const [activeContractId, setActiveContractId] = useState<string | null>(() => {
    const id = loadActiveContractId();
    if (!id) return null;
    const list = loadSavedContracts();
    return list.some((c) => c.id === id) ? id : null;
  });
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    try {
      window.localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(contractData));
    } catch {
      // Ignore storage quota errors
    }
  }, [contractData]);

  useEffect(() => {
    saveContractsToStorage(savedContracts);
  }, [savedContracts]);

  useEffect(() => {
    saveActiveContractId(activeContractId);
  }, [activeContractId]);

  const calc = useMemo(() => calculateEscrow(contractData), [contractData]);

  const activeContract = useMemo(
    () => savedContracts.find((c) => c.id === activeContractId) ?? null,
    [savedContracts, activeContractId]
  );

  const isActiveContractDirty = useMemo(() => {
    if (!activeContract) return false;
    try {
      return JSON.stringify(activeContract.data) !== JSON.stringify(contractData);
    } catch {
      return true;
    }
  }, [activeContract, contractData]);

  const showToast = (message: string) => {
    setToast(message);
    window.setTimeout(() => {
      setToast((prev) => (prev === message ? null : prev));
    }, 3200);
  };

  const handlePrint = () => {
    if (
      activeView === 'koncept' ||
      activeView === 'kalkulacka' ||
      activeView === 'ulozene'
    ) {
      setActiveView('zmluva');
      window.setTimeout(() => window.print(), 120);
    } else {
      window.print();
    }
  };

  const handleReset = () => {
    setContractData(DEFAULT_CONTRACT_DATA);
    setActiveContractId(null);
    try {
      window.localStorage.removeItem(DRAFT_STORAGE_KEY);
    } catch {
      // Ignore
    }
    showToast('Východiskový návrh zmluvy bol obnovený.');
  };

  const handleSaveAsNew = (name: string) => {
    const trimmed = name.trim();
    if (!trimmed) return;
    const now = new Date().toISOString();
    const snapshot = normalizeContractData(
      JSON.parse(JSON.stringify(contractData)) as Partial<ContractData>
    );
    const created: SavedContract = {
      id: generateContractId(),
      name: trimmed,
      createdAt: now,
      updatedAt: now,
      data: snapshot,
    };
    setSavedContracts((prev) => [created, ...prev]);
    setActiveContractId(created.id);
    showToast(`Zmluva „${trimmed}“ bola uložená.`);
  };

  const handleUpdateActive = () => {
    if (!activeContractId) return;
    const now = new Date().toISOString();
    const snapshot = normalizeContractData(
      JSON.parse(JSON.stringify(contractData)) as Partial<ContractData>
    );
    let updatedName = '';
    setSavedContracts((prev) =>
      prev.map((item) => {
        if (item.id !== activeContractId) return item;
        updatedName = item.name;
        return { ...item, updatedAt: now, data: snapshot };
      })
    );
    if (updatedName) {
      showToast(`Zmeny v zmluve „${updatedName}“ boli uložené.`);
    }
  };

  const handleLoadContract = (id: string) => {
    const found = savedContracts.find((item) => item.id === id);
    if (!found) return;
    const cloned = normalizeContractData(
      JSON.parse(JSON.stringify(found.data)) as Partial<ContractData>
    );
    setContractData(cloned);
    setActiveContractId(found.id);
    setActiveView('zmluva');
    showToast(`Načítaná zmluva „${found.name}“.`);
  };

  const handleRenameContract = (id: string, nextName: string) => {
    const trimmed = nextName.trim();
    if (!trimmed) return;
    setSavedContracts((prev) =>
      prev.map((item) =>
        item.id === id
          ? { ...item, name: trimmed, updatedAt: new Date().toISOString() }
          : item
      )
    );
    showToast(`Zmluva bola premenovaná na „${trimmed}“.`);
  };

  const handleDuplicateContract = (id: string) => {
    const source = savedContracts.find((item) => item.id === id);
    if (!source) return;
    const now = new Date().toISOString();
    const copy: SavedContract = {
      id: generateContractId(),
      name: `${source.name} (kópia)`,
      createdAt: now,
      updatedAt: now,
      data: normalizeContractData(
        JSON.parse(JSON.stringify(source.data)) as Partial<ContractData>
      ),
    };
    setSavedContracts((prev) => [copy, ...prev]);
    showToast(`Vytvorená kópia „${copy.name}“.`);
  };

  const handleDeleteContract = (id: string) => {
    const target = savedContracts.find((item) => item.id === id);
    setSavedContracts((prev) => prev.filter((item) => item.id !== id));
    if (activeContractId === id) {
      setActiveContractId(null);
    }
    if (target) {
      showToast(`Uložená zmluva „${target.name}“ bola odstránená.`);
    }
  };

  const handleCreateBlank = () => {
    setContractData(DEFAULT_CONTRACT_DATA);
    setActiveContractId(null);
    setActiveView('zmluva');
    showToast('Otvorená nová čistá zmluva.');
  };

  const handleImportJsonText = (text: string) => {
    try {
      const imported = parseImportedContractsJson(text);
      if (imported.length === 0) {
        showToast('V súbore sa nenašli žiadne platné zmluvy AkvizíciaLex.');
        return;
      }
      setSavedContracts((prev) => [...imported, ...prev]);
      showToast(
        imported.length === 1
          ? `Importovaná 1 zmluva: „${imported[0].name}“.`
          : `Importovaných zmlúv: ${imported.length}.`
      );
    } catch {
      showToast('Neplatný súbor .json. Skontrolujte, či ide o zálohu z AkvizíciaLex.');
    }
  };

  const handleExportCurrentJson = () => {
    const savedName = exportDraftJson(contractData, activeContract?.name);
    showToast(`Zmluva „${savedName}“ bola uložená do súboru .json.`);
  };

  const handleOpenJsonText = (text: string) => {
    try {
      const imported = parseImportedContractsJson(text);
      if (imported.length === 0) {
        showToast('V súbore sa nenašli žiadne platné zmluvy AkvizíciaLex.');
        return;
      }
      const first = imported[0];
      setSavedContracts((prev) => [...imported, ...prev]);
      setContractData(
        normalizeContractData(
          JSON.parse(JSON.stringify(first.data)) as Partial<ContractData>
        )
      );
      setActiveContractId(first.id);
      setActiveView('zmluva');
      showToast(
        imported.length === 1
          ? `Otvorená zmluva „${first.name}“ zo súboru .json.`
          : `Otvorená „${first.name}“ (ďalších ${imported.length - 1} pridaných do Uložených).`
      );
    } catch {
      showToast('Neplatný súbor .json. Skontrolujte, či ide o súbor z AkvizíciaLex.');
    }
  };

  const handleCopyContract = async () => {
    const text = buildContractPlainText(contractData, calc);
    try {
      await navigator.clipboard.writeText(text);
      showToast('Celý text zmluvy bol skopírovaný do schránky.');
    } catch {
      showToast('Kopírovanie sa nepodarilo. Použite export do Word (.docx).');
    }
  };

  const handleDownloadDocx = async () => {
    try {
      const { downloadContractDocx } = await import('./utils/exportContract');
      await downloadContractDocx(contractData, calc);
      showToast('Súbor Word (.docx) vrátane príloh bol vygenerovaný.');
    } catch {
      showToast('Nepodarilo sa vygenerovať súbor .docx.');
    }
  };

  const isOfflineFile =
    typeof window !== 'undefined' &&
    (window.location.protocol === 'file:' ||
      (window as unknown as { __AKVIZICIALEX_STANDALONE__?: boolean })
        .__AKVIZICIALEX_STANDALONE__ === true);

  const handleDownloadHtml = async () => {
    const downloadName = `AkviziciaLex_${BUILD_FILE_TAG}.html`;
    try {
      const response = await fetch('/AkviziciaLex.html', { cache: 'no-store' });
      if (!response.ok) {
        throw new Error('HTTP error');
      }
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = downloadName;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      showToast(`Samostatný súbor ${downloadName} bol stiahnutý.`);
    } catch {
      const fallback = document.createElement('a');
      fallback.href = '/AkviziciaLex.html';
      fallback.download = downloadName;
      document.body.appendChild(fallback);
      fallback.click();
      document.body.removeChild(fallback);
      showToast(`Otváram sťahovanie súboru ${downloadName}.`);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#FBF9F5] text-[#1C1917]">
      <TopBar
        activeView={activeView}
        onSelectView={setActiveView}
        onPrint={handlePrint}
      />

      <main className="flex-1">
        {activeView === 'koncept' && (
          <ConceptView
            data={contractData}
            calc={calc}
            onNavigate={setActiveView}
            onDownloadHtml={!isOfflineFile ? handleDownloadHtml : undefined}
          />
        )}

        {activeView === 'zmluva' && (
          <ContractDocumentView
            data={contractData}
            calc={calc}
            onChange={setContractData}
            onReset={handleReset}
            onCopyText={handleCopyContract}
            onDownloadDoc={handleDownloadDocx}
            onDownloadHtml={!isOfflineFile ? handleDownloadHtml : undefined}
            activeContractName={activeContract?.name ?? null}
            isActiveContractDirty={isActiveContractDirty}
            savedCount={savedContracts.length}
            onSaveAsNew={handleSaveAsNew}
            onUpdateActive={handleUpdateActive}
            onOpenSaved={() => setActiveView('ulozene')}
            onExportJson={handleExportCurrentJson}
            onOpenJsonText={handleOpenJsonText}
          />
        )}

        {activeView === 'prilohy' && (
          <AnnexesView
            data={contractData}
            calc={calc}
            onChange={setContractData}
            onNotify={showToast}
          />
        )}

        {activeView === 'kalkulacka' && (
          <NotaryCalculatorView
            data={contractData}
            calc={calc}
            onChange={setContractData}
            onNavigate={setActiveView}
          />
        )}

        {activeView === 'ulozene' && (
          <SavedContractsView
            contracts={savedContracts}
            activeContractId={activeContractId}
            currentData={contractData}
            isCurrentDirty={isActiveContractDirty}
            onSaveAsNew={handleSaveAsNew}
            onUpdateActive={handleUpdateActive}
            onLoadContract={handleLoadContract}
            onRenameContract={handleRenameContract}
            onDuplicateContract={handleDuplicateContract}
            onDeleteContract={handleDeleteContract}
            onCreateBlank={handleCreateBlank}
            onImportJsonText={handleImportJsonText}
            onNotify={showToast}
          />
        )}
      </main>

      <footer className="no-print border-t border-[#DFD9CE] bg-[#F2EEE7]/60">
        <div className="mx-auto flex max-w-[1400px] flex-col items-start justify-between gap-2 px-6 py-5 text-[12.5px] text-[#57534E] sm:flex-row sm:items-center lg:px-10">
          <span>
            AkvizíciaLex · Návrh nepomenovanej zmluvy podľa § 269 ods. 2 Obchodného zákonníka SR
          </span>
          <div className="flex flex-wrap items-center gap-4">
            <span>Údaje sa priebežne ukladajú iba vo vašom prehliadači</span>
            {!isOfflineFile && (
              <button
                type="button"
                onClick={handleDownloadHtml}
                className="cursor-pointer font-medium text-[#1E3A5F] underline-offset-2 hover:underline whitespace-nowrap"
              >
                Stiahnuť offline HTML
              </button>
            )}
          </div>
        </div>
      </footer>

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="no-print fixed bottom-6 right-6 z-50 rounded-md bg-[#1C1917] px-4 py-2.5 text-[13px] font-medium text-white shadow-lg"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
