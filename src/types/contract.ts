export type ActiveView = 'koncept' | 'zmluva' | 'prilohy' | 'kalkulacka' | 'ulozene';

export type PricingMode = 'fixed_known' | 'deferred_recommendation';

export type VatRegime = 'non_payer' | 'gross_included' | 'net_plus_vat';

export type DisputeForum = 'courts' | 'arbitration';

export type ClientEntityType = 'sro' | 'fo';

export type ConsumerContractChannel = 'distance_or_off_premises' | 'in_person';

export interface PartyInfo {
  name: string;
  seat: string;
  ico: string;
  dic: string;
  icdph: string;
  register: string;
  representative: string;
  email: string;
  phone: string;
  iban: string;
  bank: string;
}

export interface ContractData {
  contractNumber: string;
  placeOfSigning: string;
  dateOfSigning: string;
  clientEntityType: ClientEntityType;
  clientIsVatPayer: boolean;
  clientBirthDate: string;
  includeConsumerProtection: boolean;
  consumerContractChannel: ConsumerContractChannel;
  client: PartyInfo;
  provider: PartyInfo;
  transactionSubject: string;
  transactionCategory:
    | 'obchodny_podiel'
    | 'nehnutelnost'
    | 'pozemok_projekt'
    | 'podnik'
    | 'ine_aktivo';
  pricingMode: PricingMode;
  priceRecommendationNoticeDays: number;
  clientBasePrice: number;
  offeredPurchasePrice: number;
  vatRegime: VatRegime;
  vatRate: number;
  currency: 'EUR';
  protectionMonths: number;
  nonCompeteMonths: number;
  priorContactProofDays: number;
  penaltyPercent: number;
  penaltyMinEUR: number;
  circumventionFeeMultiplier: number;
  nonCompetePenaltyEUR: number;
  confidentialityPenaltyEUR: number;
  escrowReleaseDays: number;
  notaryAnnouncedLater: boolean;
  notaryName: string;
  notaryOfficeAddress: string;
  notaryFeePaidBy: 'buyer_first_provider_second' | 'buyer' | 'client' | 'shared';
  notificationEmailClient: string;
  notificationEmailProvider: string;
  contractTermMonths: number;
  disputeForum: DisputeForum;
  arbitrationCourtName: string;
  includePriceFloorProtection: boolean;
  includeNonSolicitation: boolean;
  includeExclusivity: boolean;
  exclusivityMonths: number;
  includeStrictNonCompete: boolean;
  includePenalties: boolean;
  includePenaltyPercent: boolean;
  includePenaltyMultiplier: boolean;
  includePenaltyMin: boolean;
  includeNonCompetePenalty: boolean;
  includeConfidentialityPenalty: boolean;
  includeModelExamples: boolean;
  simplifyVatInContract: boolean;
  includeExekucnyTitulNote: boolean;
  includeCoProviderOption: boolean;
  coProviderName: string;
  coProviderIco: string;
  coProviderIban: string;
  coProviderSharePercent: number;
  // Buyer registration Annex 2 fields
  sampleBuyerName: string;
  sampleBuyerIco: string;
  sampleBuyerContactPerson: string;
  sampleBuyerEmail: string;
  sampleBuyerPhone: string;
  sampleBuyerOfferPrice: number;
  sampleRegistrationDate: string;
  sampleRegistrationId: string;
  clauseOverrides: Record<string, string>;
  subitemOverrides: Record<string, string>;
  deletedClauses: string[];
}

export interface EscrowCalculation {
  clientBasePrice: number;
  offeredPurchasePrice: number;
  grossSpread: number;
  isValidSpread: boolean;
  vatRate: number;
  vatRegime: VatRegime;
  providerNetRevenue: number;
  providerVatAmount: number;
  providerTotalInvoice: number;
  buyerTotalPayment: number;
  clientNetReceipt: number;
  marginPercentOfBase: number;
  marginPercentOfPurchase: number;
  penaltyAmount: number;
  penaltyByPercent: number;
  penaltyByMultiplier: number;
  primaryProviderSharePercent: number;
  primaryProviderShareAmount: number;
  coProviderShareAmount: number;
  estimatedNotaryCustodyFee: number;
  estimatedNotaryCustodyFeeWithVat: number;
}

export interface SavedContract {
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
  data: ContractData;
}

