/**
 * Rwandan commercial banks regulated under the National Bank of Rwanda (BNR)
 * supervisory portfolio, with full profile fixtures:
 * - Overview & Corporate Profile (RWANDA_BANKS)
 * - Ownership & Group (RWANDA_INSTITUTION_GROUPS, RWANDA_SHAREHOLDERS)
 * - Financial Performance & Prudential Indicators (RWANDA_FIN_BASELINES)
 * - Risk Profile (RWANDA_RATING_DIMENSIONS, RWANDA_RISK_ASSESSMENTS)
 * - Documents & Activity (RWANDA_DOCUMENTS, RWANDA_ACTIVITY_EVENTS)
 * - Branch Network seeds (RWANDA_BRANCH_SEEDS)
 *
 * All UUIDs use deterministic demoUuid(1, 201..209) so they match the backend
 * Flyway migration V22__seed_rwanda_banks.sql in live API mode.
 * Figures are illustrative demo data.
 */
import { demoUuid, iso, isoDay } from '@/mocks/fixtures/demoIds'
import { JURISDICTIONS } from '@/mocks/fixtures/identity.fixture'
import { SUPERVISORY_TEAMS } from '@/mocks/fixtures/people.fixture'
import type { RiskRating } from '@/types/common'
import type {
  ActivityEvent,
  Institution,
  InstitutionDocument,
  InstitutionGroup,
  RatingDimension,
  Shareholder,
} from '@/types/institution'
import type { RiskAssessment } from '@/types/supervision'

const [MBA] = JURISDICTIONS.map((j) => j.id)
const TEAM_A = SUPERVISORY_TEAMS[0]
const TEAM_B = SUPERVISORY_TEAMS[1]

export const RWANDA_INST_IDS = {
  accessRw: demoUuid(1, 201),
  boaRw: demoUuid(1, 202),
  bkRw: demoUuid(1, 203),
  bprRw: demoUuid(1, 204),
  ecobankRw: demoUuid(1, 205),
  equityRw: demoUuid(1, 206),
  gtbRw: demoUuid(1, 207),
  imRw: demoUuid(1, 208),
  ncbaRw: demoUuid(1, 209),
} as const

interface RwandaBankSeed {
  id: string
  seq: number
  code: string
  legalName: string
  tradingName: string
  registrationNumber: string
  licenceNumber: string
  legalForm: Institution['legalForm']
  ownershipType: Institution['ownershipType']
  incorporation: string
  licenceIssue: string
  commencement: string
  address: string
  website: string
  contactName: string
  liaisonName: string
  team: typeof TEAM_A
  leadSupervisorId: string
  riskRating: RiskRating
  supervisoryRating: 1 | 2 | 3 | 4 | 5
  portfolioStatus: Institution['portfolioStatus']
  lastExam: string
  openFindingsCount: number
  branches: number
  assetsMM: string
  onWatchlist: boolean
  notes: string
  logo: { bg: string; fg: string; accent: string; monogram: string }
  // Ownership & Group
  groupName: string
  groupId: string
  parentEntity: string
  consolidatedSupervision: InstitutionGroup['consolidatedSupervision']
  groupExposureMM: string
  groupNotes: string
  shareholders: Array<{
    name: string
    pct: string
    beneficial: boolean
    related?: string[]
  }>
  // Financial & Prudential baseline (Q4-2024 start, drifts to Q3-2026)
  fin: {
    assets: number
    car: number
    npl: number
    liq: number
    roa: number
    roe: number
    profit: number
    drift: number
  }
  // CAMELS commentary & scores
  camels: Array<{
    dimension: RatingDimension['dimension']
    composite: 1 | 2 | 3 | 4 | 5
    rating: RiskRating
    trend: RatingDimension['trend']
    commentary: string
  }>
  // 2026 Annual Risk Assessment
  raComposite: number
  raStatus: RiskAssessment['status']
  raDims: Array<{ name: string; intrinsic: number; control: number }>
  // Branch managers
  branchManagers: string[]
}

const RWANDA_SEEDS: RwandaBankSeed[] = [
  {
    id: RWANDA_INST_IDS.accessRw,
    seq: 201,
    code: 'ACC-RW',
    legalName: 'Access Bank (Rwanda) Plc',
    tradingName: 'Access Bank Rwanda',
    registrationNumber: 'RDB-100004812',
    licenceNumber: 'BNR/CB/2009/001',
    legalForm: 'Public Limited Company',
    ownershipType: 'Subsidiary of Foreign Group',
    incorporation: iso(1995, 5, 18),
    licenceIssue: iso(2009, 1, 12),
    commencement: iso(2009, 2, 1),
    address: 'UTC Building, KN 4 Avenue, Nyarugenge, Kigali, Rwanda',
    website: 'https://rwanda.accessbankplc.com',
    contactName: 'Jean-Paul Mugisha',
    liaisonName: 'Aline Uwimana',
    team: TEAM_A,
    leadSupervisorId: '5a4b3c2d-1e0f-4a98-8776-6554433221a2',
    riskRating: 'Low',
    supervisoryRating: 2,
    portfolioStatus: 'Satisfactory',
    lastExam: iso(2026, 6, 14),
    openFindingsCount: 1,
    branches: 8,
    assetsMM: '342.80',
    onWatchlist: false,
    notes: 'Subsidiary of Access Bank Plc; strong corporate trade finance and regional cross-border corridor presence in Kigali.',
    logo: { bg: '#00205B', fg: '#FFFFFF', accent: '#EE3124', monogram: 'ACR' },
    groupName: 'Access Holdings Group (East Africa)',
    groupId: 'GRP-ACC-RW',
    parentEntity: 'Access Holdings Plc (Nigeria)',
    consolidatedSupervision: 'Consolidated',
    groupExposureMM: '32792.80',
    groupNotes: 'Cross-border supervisory college coordinated between BNR and CBN under regional MoU.',
    shareholders: [
      { name: 'Access Bank Plc', pct: '91.5', beneficial: false, related: ['Access Bank Kenya Plc', 'Access Bank Tanzania Ltd'] },
      { name: 'Rwanda Institutional Investors Consortium', pct: '8.5', beneficial: true, related: ['Access Pension Custodians'] },
    ],
    fin: { assets: 295.0, car: 19.4, npl: 3.1, liq: 152.0, roa: 1.95, roe: 16.4, profit: 5.75, drift: 1.022 },
    camels: [
      { dimension: 'Capital Adequacy', composite: 2, rating: 'Low', trend: 'Stable', commentary: 'CAR above 19% comfortably exceeds the 15% BNR prudential floor; strong parent capital backing.' },
      { dimension: 'Asset Quality', composite: 2, rating: 'Low', trend: 'Improving', commentary: 'NPL ratio trending down toward 2.8% with well-collateralised corporate and SME exposures.' },
      { dimension: 'Management', composite: 2, rating: 'Low', trend: 'Stable', commentary: 'Experienced Kigali executive team aligned with Access Group enterprise risk standards.' },
      { dimension: 'Earnings', composite: 2, rating: 'Low', trend: 'Improving', commentary: 'Healthy net interest margins supported by trade finance fee income and FX flows.' },
      { dimension: 'Liquidity', composite: 1, rating: 'Low', trend: 'Stable', commentary: 'LCR above 150% with diversified institutional and retail deposit funding.' },
      { dimension: 'Sensitivity to Market Risk', composite: 2, rating: 'Low', trend: 'Stable', commentary: 'FX open positions actively hedged within BNR net open position limits.' },
    ],
    raComposite: 2.1,
    raStatus: 'Completed',
    raDims: [
      { name: 'Credit Risk', intrinsic: 3, control: 2 },
      { name: 'Liquidity Risk', intrinsic: 2, control: 2 },
      { name: 'Operational & Cyber Risk', intrinsic: 3, control: 2 },
      { name: 'AML/CFT Risk', intrinsic: 3, control: 2 },
      { name: 'Governance & Compliance', intrinsic: 2, control: 2 },
      { name: 'Market & FX Risk', intrinsic: 2, control: 2 },
    ],
    branchManagers: ['Patrick Habimana', 'Claudine Mukamana', 'Eric Ndayisaba', 'Diane Uwase'],
  },
  {
    id: RWANDA_INST_IDS.boaRw,
    seq: 202,
    code: 'BOA-RW',
    legalName: 'Bank of Africa Rwanda Plc',
    tradingName: 'Bank of Africa Rwanda',
    registrationNumber: 'RDB-100019344',
    licenceNumber: 'BNR/CB/2015/004',
    legalForm: 'Public Limited Company',
    ownershipType: 'Subsidiary of Foreign Group',
    incorporation: iso(2003, 9, 4),
    licenceIssue: iso(2015, 10, 20),
    commencement: iso(2015, 11, 2),
    address: 'KN 2 Avenue, CHIC Complex, Nyarugenge, Kigali, Rwanda',
    website: 'https://www.boarwanda.com',
    contactName: 'Emmanuel Nkurunziza',
    liaisonName: 'Sandrine Ingabire',
    team: TEAM_A,
    leadSupervisorId: '5a4b3c2d-1e0f-4a98-8776-6554433221a2',
    riskRating: 'Medium',
    supervisoryRating: 2,
    portfolioStatus: 'Under Review',
    lastExam: iso(2026, 5, 22),
    openFindingsCount: 2,
    branches: 14,
    assetsMM: '268.40',
    onWatchlist: false,
    notes: 'Member of BOA Group (BMCE Bank of Africa); SME and retail franchise expanding digital channels across Rwanda.',
    logo: { bg: '#006B3F', fg: '#FFFFFF', accent: '#F59E0B', monogram: 'BOA' },
    groupName: 'Bank of Africa Group',
    groupId: 'GRP-BOA-RW',
    parentEntity: 'BOA Group S.A. / Bank of Africa — BMCE Group',
    consolidatedSupervision: 'Consolidated',
    groupExposureMM: '14268.40',
    groupNotes: 'Part of pan-African BOA Group network; annual home-host supervisory information exchange active.',
    shareholders: [
      { name: 'BOA Group S.A.', pct: '78.2', beneficial: false, related: ['Bank of Africa Kenya Ltd', 'Bank of Africa Uganda Ltd'] },
      { name: 'AGASEKE Investment Holdings Ltd', pct: '14.3', beneficial: true },
      { name: 'Local Minority Shareholders', pct: '7.5', beneficial: false },
    ],
    fin: { assets: 232.0, car: 16.8, npl: 4.3, liq: 136.0, roa: 1.42, roe: 13.8, profit: 3.30, drift: 1.021 },
    camels: [
      { dimension: 'Capital Adequacy', composite: 2, rating: 'Low', trend: 'Stable', commentary: 'CAR around 17.5% provides adequate cushion for SME portfolio growth.' },
      { dimension: 'Asset Quality', composite: 3, rating: 'Medium', trend: 'Stable', commentary: 'NPL ratio at 4.0% reflects legacy SME restructuring; collateral recovery progressing.' },
      { dimension: 'Management', composite: 2, rating: 'Low', trend: 'Improving', commentary: 'Strengthened credit underwriting governance and core banking controls in 2026.' },
      { dimension: 'Earnings', composite: 2, rating: 'Low', trend: 'Stable', commentary: 'Steady operating income; cost-to-income improving as digital transaction share rises.' },
      { dimension: 'Liquidity', composite: 2, rating: 'Low', trend: 'Stable', commentary: 'LCR near 140% supported by retail savings and corporate transaction accounts.' },
      { dimension: 'Sensitivity to Market Risk', composite: 2, rating: 'Low', trend: 'Stable', commentary: 'Moderate interest-rate re-pricing gap managed via ALCO limits.' },
    ],
    raComposite: 2.5,
    raStatus: 'In Progress',
    raDims: [
      { name: 'Credit Risk', intrinsic: 3, control: 3 },
      { name: 'Liquidity Risk', intrinsic: 2, control: 2 },
      { name: 'Operational & Cyber Risk', intrinsic: 3, control: 2 },
      { name: 'AML/CFT Risk', intrinsic: 3, control: 2 },
      { name: 'Governance & Compliance', intrinsic: 2, control: 2 },
      { name: 'Market & FX Risk', intrinsic: 2, control: 2 },
    ],
    branchManagers: ['Jean-Claude Bizimana', 'Solange Mukeshimana', 'Olivier Tuyishime', 'Grace Uwera'],
  },
  {
    id: RWANDA_INST_IDS.bkRw,
    seq: 203,
    code: 'BK-RW',
    legalName: 'Bank of Kigali Plc',
    tradingName: 'Bank of Kigali',
    registrationNumber: 'RDB-100000101',
    licenceNumber: 'BNR/CB/1966/001',
    legalForm: 'Public Limited Company',
    ownershipType: 'Public Listed',
    incorporation: iso(1966, 12, 22),
    licenceIssue: iso(1967, 1, 15),
    commencement: iso(1967, 2, 1),
    address: 'Plot 6112, KN 4 Avenue, Nyarugenge, Kigali, Rwanda',
    website: 'https://www.bk.rw',
    contactName: 'Dr. Diane Karusisi (Office)',
    liaisonName: 'Jean-Baptiste Habyarimana',
    team: TEAM_A,
    leadSupervisorId: '5a4b3c2d-1e0f-4a98-8776-6554433221a2',
    riskRating: 'Low',
    supervisoryRating: 1,
    portfolioStatus: 'Satisfactory',
    lastExam: iso(2026, 8, 19),
    openFindingsCount: 0,
    branches: 74,
    assetsMM: '2185.60',
    onWatchlist: false,
    notes: 'Domestic Systemically Important Bank (D-SIB) and largest commercial bank in Rwanda; cross-listed on RSE and NSE via BK Group Plc.',
    logo: { bg: '#003DA5', fg: '#FFFFFF', accent: '#FDB913', monogram: 'BK' },
    groupName: 'BK Group Plc',
    groupId: 'GRP-BKG-RW',
    parentEntity: 'BK Group Plc (Rwanda Stock Exchange & NSE listed)',
    consolidatedSupervision: 'Consolidated',
    groupExposureMM: '2460.00',
    groupNotes: 'Flagship Rwandan financial services group spanning banking, general insurance, capital markets, and digital tech.',
    shareholders: [
      { name: 'BK Group Plc', pct: '100.0', beneficial: false, related: ['BK General Insurance Ltd', 'BK Capital Ltd', 'BK TecHouse Ltd'] },
    ],
    fin: { assets: 1890.0, car: 21.8, npl: 2.6, liq: 164.0, roa: 3.10, roe: 22.4, profit: 58.60, drift: 1.024 },
    camels: [
      { dimension: 'Capital Adequacy', composite: 1, rating: 'Low', trend: 'Stable', commentary: 'CAR above 22% with strong internal capital generation and D-SIB buffer fully met.' },
      { dimension: 'Asset Quality', composite: 1, rating: 'Low', trend: 'Improving', commentary: 'NPL ratio around 2.3% with high IFRS 9 Stage 3 provisioning coverage.' },
      { dimension: 'Management', composite: 1, rating: 'Low', trend: 'Stable', commentary: 'Mature board governance, strong risk culture, and leading digital banking execution.' },
      { dimension: 'Earnings', composite: 1, rating: 'Low', trend: 'Improving', commentary: 'Market-leading ROE above 22% backed by scale efficiencies and non-funded income.' },
      { dimension: 'Liquidity', composite: 1, rating: 'Low', trend: 'Stable', commentary: 'LCR near 170% anchored by Rwanda’s largest retail and corporate deposit base.' },
      { dimension: 'Sensitivity to Market Risk', composite: 2, rating: 'Low', trend: 'Stable', commentary: 'Well-managed duration and FX risk across treasury and government securities books.' },
    ],
    raComposite: 1.4,
    raStatus: 'Completed',
    raDims: [
      { name: 'Credit Risk', intrinsic: 2, control: 1 },
      { name: 'Liquidity Risk', intrinsic: 1, control: 1 },
      { name: 'Operational & Cyber Risk', intrinsic: 2, control: 1 },
      { name: 'AML/CFT Risk', intrinsic: 2, control: 1 },
      { name: 'Governance & Compliance', intrinsic: 1, control: 1 },
      { name: 'Market & FX Risk', intrinsic: 2, control: 2 },
    ],
    branchManagers: ['Fidele Niyonkuru', 'Chantal Uwamahoro', 'Theogene Munyaneza', 'Clarisse Mukandayisenga', 'Innocent Gasana'],
  },
  {
    id: RWANDA_INST_IDS.bprRw,
    seq: 204,
    code: 'BPR-RW',
    legalName: 'BPR Bank Rwanda Plc',
    tradingName: 'BPR Bank Rwanda',
    registrationNumber: 'RDB-100000245',
    licenceNumber: 'BNR/CB/2008/002',
    legalForm: 'Public Limited Company',
    ownershipType: 'Subsidiary of Foreign Group',
    incorporation: iso(1975, 8, 4),
    licenceIssue: iso(2008, 1, 21),
    commencement: iso(2008, 2, 1),
    address: 'KN 67 Street, Nyarugenge, Kigali, Rwanda',
    website: 'https://www.bpr.rw',
    contactName: 'Georges Rubagumya',
    liaisonName: 'Nadine Umutoni',
    team: TEAM_A,
    leadSupervisorId: '5a4b3c2d-1e0f-4a98-8776-6554433221a2',
    riskRating: 'Medium',
    supervisoryRating: 2,
    portfolioStatus: 'Satisfactory',
    lastExam: iso(2026, 7, 9),
    openFindingsCount: 2,
    branches: 154,
    assetsMM: '985.40',
    onWatchlist: false,
    notes: 'Second-largest bank by branch footprint following the KCB Bank Rwanda & Banque Populaire du Rwanda merger; extensive rural and retail network.',
    logo: { bg: '#006838', fg: '#FFFFFF', accent: '#8CC63F', monogram: 'BPR' },
    groupName: 'KCB Group Plc (Rwanda)',
    groupId: 'GRP-KCB-RW',
    parentEntity: 'KCB Group Plc (Nairobi Securities Exchange listed)',
    consolidatedSupervision: 'Consolidated',
    groupExposureMM: '15420.00',
    groupNotes: 'Post-merger integration with KCB Group core banking completed; consolidated oversight with CBK.',
    shareholders: [
      { name: 'KCB Group Plc', pct: '87.6', beneficial: false, related: ['KCB Bank Kenya Ltd', 'KCB Bank Uganda Ltd', 'NBK Ltd'] },
      { name: 'Rwanda Cooperative & Local Shareholders', pct: '12.4', beneficial: true },
    ],
    fin: { assets: 855.0, car: 18.2, npl: 4.1, liq: 144.0, roa: 2.15, roe: 17.8, profit: 18.40, drift: 1.021 },
    camels: [
      { dimension: 'Capital Adequacy', composite: 2, rating: 'Low', trend: 'Improving', commentary: 'CAR above 18.5% strengthened by post-merger retained earnings and KCB Group support.' },
      { dimension: 'Asset Quality', composite: 2, rating: 'Low', trend: 'Improving', commentary: 'Legacy BPR retail/agri NPLs steadily declining to ~3.8% under unified credit scoring.' },
      { dimension: 'Management', composite: 2, rating: 'Low', trend: 'Stable', commentary: 'Post-merger governance stabilised with strong board risk and audit committee oversight.' },
      { dimension: 'Earnings', composite: 2, rating: 'Low', trend: 'Improving', commentary: 'Merger cost synergies driving ROE expansion above 18%.' },
      { dimension: 'Liquidity', composite: 2, rating: 'Low', trend: 'Stable', commentary: 'Broad nationwide retail deposit base sustains LCR near 150%.' },
      { dimension: 'Sensitivity to Market Risk', composite: 2, rating: 'Low', trend: 'Stable', commentary: 'Conservative treasury book focused on Rwandan sovereign bills and bonds.' },
    ],
    raComposite: 2.2,
    raStatus: 'Completed',
    raDims: [
      { name: 'Credit Risk', intrinsic: 3, control: 2 },
      { name: 'Liquidity Risk', intrinsic: 2, control: 2 },
      { name: 'Operational & Cyber Risk', intrinsic: 3, control: 2 },
      { name: 'AML/CFT Risk', intrinsic: 2, control: 2 },
      { name: 'Governance & Compliance', intrinsic: 2, control: 2 },
      { name: 'Market & FX Risk', intrinsic: 2, control: 2 },
    ],
    branchManagers: ['Celestin Hakizimana', 'Marie-Claire Nyirahabimana', 'Bosco Niyonsenga', 'Beata Mukarwego', 'Pascal Rwagasore'],
  },
  {
    id: RWANDA_INST_IDS.ecobankRw,
    seq: 205,
    code: 'ECO-RW',
    legalName: 'Ecobank Rwanda Plc',
    tradingName: 'Ecobank Rwanda',
    registrationNumber: 'RDB-100009128',
    licenceNumber: 'BNR/CB/2007/003',
    legalForm: 'Public Limited Company',
    ownershipType: 'Subsidiary of Foreign Group',
    incorporation: iso(1995, 7, 10),
    licenceIssue: iso(2007, 7, 16),
    commencement: iso(2007, 8, 1),
    address: 'Avenue de la Paix, Plot 14, Nyarugenge, Kigali, Rwanda',
    website: 'https://www.ecobank.com/rw',
    contactName: 'Thierry Nshuti',
    liaisonName: 'Josiane Mukankusi',
    team: TEAM_B,
    leadSupervisorId: '5a4b3c2d-1e0f-4a98-8776-6554433221a4',
    riskRating: 'Medium',
    supervisoryRating: 2,
    portfolioStatus: 'Satisfactory',
    lastExam: iso(2026, 4, 28),
    openFindingsCount: 1,
    branches: 11,
    assetsMM: '412.50',
    onWatchlist: false,
    notes: 'Pan-African subsidiary of Ecobank Transnational Incorporated (ETI); strong corporate, cash management, and cross-border payments franchise.',
    logo: { bg: '#005A8B', fg: '#FFFFFF', accent: '#84CC16', monogram: 'ECR' },
    groupName: 'Ecobank Transnational Group',
    groupId: 'GRP-ETI-RW',
    parentEntity: 'Ecobank Transnational Incorporated (Lomé, Togo)',
    consolidatedSupervision: 'Consolidated',
    groupExposureMM: '27950.00',
    groupNotes: 'Part of 33-country ETI network; regional liquidity and IT platforms centrally overseen.',
    shareholders: [
      { name: 'Ecobank Transnational Incorporated (ETI)', pct: '94.0', beneficial: false, related: ['Ecobank Kenya Ltd', 'Ecobank Uganda Ltd', 'eProcess International'] },
      { name: 'Rwanda Private Investors', pct: '6.0', beneficial: true },
    ],
    fin: { assets: 358.0, car: 17.6, npl: 3.6, liq: 149.0, roa: 1.85, roe: 16.9, profit: 6.62, drift: 1.02 },
    camels: [
      { dimension: 'Capital Adequacy', composite: 2, rating: 'Low', trend: 'Stable', commentary: 'CAR around 18.4% meets internal ICAAP targets and BNR regulatory buffers.' },
      { dimension: 'Asset Quality', composite: 2, rating: 'Low', trend: 'Stable', commentary: 'Corporate-weighted loan book maintains NPL ratio near 3.3%.' },
      { dimension: 'Management', composite: 2, rating: 'Low', trend: 'Stable', commentary: 'Strong compliance and regional payments risk controls via ETI group hub.' },
      { dimension: 'Earnings', composite: 2, rating: 'Low', trend: 'Improving', commentary: 'Fee and commission income from Rapidtransfer and Omni Plus sustains ROE near 17%.' },
      { dimension: 'Liquidity', composite: 2, rating: 'Low', trend: 'Stable', commentary: 'LCR above 150% with healthy corporate CASA balances.' },
      { dimension: 'Sensitivity to Market Risk', composite: 2, rating: 'Low', trend: 'Stable', commentary: 'Active FX desk operating strictly within daily VaR and NOP ceilings.' },
    ],
    raComposite: 2.3,
    raStatus: 'Completed',
    raDims: [
      { name: 'Credit Risk', intrinsic: 3, control: 2 },
      { name: 'Liquidity Risk', intrinsic: 2, control: 2 },
      { name: 'Operational & Cyber Risk', intrinsic: 3, control: 2 },
      { name: 'AML/CFT Risk', intrinsic: 3, control: 2 },
      { name: 'Governance & Compliance', intrinsic: 2, control: 2 },
      { name: 'Market & FX Risk', intrinsic: 2, control: 2 },
    ],
    branchManagers: ['Alexis Karangwa', 'Esperance Mukamana', 'Didier Ntwari', 'Vestine Uwingabire'],
  },
  {
    id: RWANDA_INST_IDS.equityRw,
    seq: 206,
    code: 'EQB-RW',
    legalName: 'Equity Bank Rwanda Plc',
    tradingName: 'Equity Bank Rwanda',
    registrationNumber: 'RDB-100024610',
    licenceNumber: 'BNR/CB/2011/006',
    legalForm: 'Public Limited Company',
    ownershipType: 'Subsidiary of Foreign Group',
    incorporation: iso(2011, 2, 14),
    licenceIssue: iso(2011, 9, 12),
    commencement: iso(2011, 10, 17),
    address: 'Grand Pension Plaza, KN 4 Avenue, Nyarugenge, Kigali, Rwanda',
    website: 'https://equitygroupholdings.com/rw',
    contactName: 'Hannington Namara (Office)',
    liaisonName: 'Fabrice Mugabo',
    team: TEAM_A,
    leadSupervisorId: '5a4b3c2d-1e0f-4a98-8776-6554433221a2',
    riskRating: 'Low',
    supervisoryRating: 1,
    portfolioStatus: 'Satisfactory',
    lastExam: iso(2026, 7, 29),
    openFindingsCount: 0,
    branches: 22,
    assetsMM: '910.20',
    onWatchlist: false,
    notes: 'Fast-growing Tier-1 subsidiary of Equity Group Holdings Plc; market leader in agency banking, MSME lending, and digital payments.',
    logo: { bg: '#8B1D24', fg: '#FFFFFF', accent: '#D4AF37', monogram: 'EQR' },
    groupName: 'Equity Group Holdings',
    groupId: 'GRP-EQG-RW',
    parentEntity: 'Equity Group Holdings Plc (Nairobi Securities Exchange listed)',
    consolidatedSupervision: 'Consolidated',
    groupExposureMM: '13850.00',
    groupNotes: 'Key regional growth engine for Equity Group Holdings; joint CBK–BNR supervisory college.',
    shareholders: [
      { name: 'Equity Group Holdings Plc', pct: '99.1', beneficial: false, related: ['Equity Bank Kenya Ltd', 'Equity BCDC (DRC)', 'Equity Bank Uganda Ltd'] },
      { name: 'Rwanda Employee Share Ownership Plan', pct: '0.9', beneficial: true },
    ],
    fin: { assets: 765.0, car: 20.1, npl: 2.9, liq: 158.0, roa: 2.85, roe: 21.2, profit: 21.80, drift: 1.026 },
    camels: [
      { dimension: 'Capital Adequacy', composite: 1, rating: 'Low', trend: 'Improving', commentary: 'CAR near 21% backed by robust retained profitability and parent capital strength.' },
      { dimension: 'Asset Quality', composite: 2, rating: 'Low', trend: 'Improving', commentary: 'Granular MSME and retail portfolio keeps NPL ratio below 2.7%.' },
      { dimension: 'Management', composite: 1, rating: 'Low', trend: 'Stable', commentary: 'High-performing executive leadership with mature agency-banking oversight.' },
      { dimension: 'Earnings', composite: 1, rating: 'Low', trend: 'Improving', commentary: 'ROE above 21% driven by high digital transaction volumes and low-cost deposits.' },
      { dimension: 'Liquidity', composite: 1, rating: 'Low', trend: 'Stable', commentary: 'LCR above 160% supported by extensive Equitel/agent deposit mobilisation.' },
      { dimension: 'Sensitivity to Market Risk', composite: 2, rating: 'Low', trend: 'Stable', commentary: 'Balanced asset-liability profile with low sensitivity to rate shocks.' },
    ],
    raComposite: 1.6,
    raStatus: 'Completed',
    raDims: [
      { name: 'Credit Risk', intrinsic: 2, control: 1 },
      { name: 'Liquidity Risk', intrinsic: 2, control: 1 },
      { name: 'Operational & Cyber Risk', intrinsic: 2, control: 2 },
      { name: 'AML/CFT Risk', intrinsic: 2, control: 2 },
      { name: 'Governance & Compliance', intrinsic: 1, control: 1 },
      { name: 'Market & FX Risk', intrinsic: 2, control: 2 },
    ],
    branchManagers: ['Samuel Kamanzi', 'Rachel Umutoniwase', 'Gilbert Nshimiyimana', 'Lilian Mukamana'],
  },
  {
    id: RWANDA_INST_IDS.gtbRw,
    seq: 207,
    code: 'GTB-RW',
    legalName: 'Guaranty Trust Bank (Rwanda) Plc',
    tradingName: 'Guaranty Trust Bank Rwanda',
    registrationNumber: 'RDB-100003719',
    licenceNumber: 'BNR/CB/2013/005',
    legalForm: 'Public Limited Company',
    ownershipType: 'Subsidiary of Foreign Group',
    incorporation: iso(1983, 6, 15),
    licenceIssue: iso(2013, 12, 18),
    commencement: iso(2014, 1, 6),
    address: 'KN 2 Avenue, Plot 1370, Nyarugenge, Kigali, Rwanda',
    website: 'https://www.gtbank.co.rw',
    contactName: 'Yusuf Abdullahi',
    liaisonName: 'Clementine Uwimana',
    team: TEAM_B,
    leadSupervisorId: '5a4b3c2d-1e0f-4a98-8776-6554433221a4',
    riskRating: 'Low',
    supervisoryRating: 2,
    portfolioStatus: 'Satisfactory',
    lastExam: iso(2026, 6, 4),
    openFindingsCount: 1,
    branches: 14,
    assetsMM: '295.70',
    onWatchlist: false,
    notes: 'East African subsidiary of Guaranty Trust Holding Company Plc (GTCO); disciplined cost structure and strong corporate/digital franchise.',
    logo: { bg: '#E14817', fg: '#FFFFFF', accent: '#FFFFFF', monogram: 'GTR' },
    groupName: 'Guaranty Trust Holding Company (GTCO)',
    groupId: 'GRP-GTCO-RW',
    parentEntity: 'Guaranty Trust Holding Company Plc (NGX & LSE listed)',
    consolidatedSupervision: 'Consolidated',
    groupExposureMM: '14895.70',
    groupNotes: 'Operates under GTCO East Africa hub alongside GTBank Kenya and GTBank Uganda.',
    shareholders: [
      { name: 'Guaranty Trust Bank (Kenya) Ltd / GTCO', pct: '92.4', beneficial: false, related: ['Guaranty Trust Bank (Kenya) Ltd', 'Guaranty Trust Bank (Uganda) Ltd'] },
      { name: 'Rwanda Development & Private Shareholders', pct: '7.6', beneficial: true },
    ],
    fin: { assets: 256.0, car: 20.6, npl: 2.8, liq: 155.0, roa: 2.25, roe: 17.5, profit: 5.76, drift: 1.021 },
    camels: [
      { dimension: 'Capital Adequacy', composite: 1, rating: 'Low', trend: 'Stable', commentary: 'CAR above 21% reflects disciplined risk-weighted asset management.' },
      { dimension: 'Asset Quality', composite: 2, rating: 'Low', trend: 'Stable', commentary: 'Selective underwriting keeps NPL ratio low at ~2.5%.' },
      { dimension: 'Management', composite: 2, rating: 'Low', trend: 'Stable', commentary: 'Strong group risk governance and clean regulatory reporting track record.' },
      { dimension: 'Earnings', composite: 2, rating: 'Low', trend: 'Improving', commentary: 'Consistent profitability with industry-leading cost discipline.' },
      { dimension: 'Liquidity', composite: 1, rating: 'Low', trend: 'Stable', commentary: 'LCR near 160% with high proportion of liquid sovereign instruments.' },
      { dimension: 'Sensitivity to Market Risk', composite: 2, rating: 'Low', trend: 'Stable', commentary: 'Low trading book exposure and conservative FX limits.' },
    ],
    raComposite: 1.9,
    raStatus: 'Completed',
    raDims: [
      { name: 'Credit Risk', intrinsic: 2, control: 2 },
      { name: 'Liquidity Risk', intrinsic: 2, control: 1 },
      { name: 'Operational & Cyber Risk', intrinsic: 2, control: 2 },
      { name: 'AML/CFT Risk', intrinsic: 2, control: 2 },
      { name: 'Governance & Compliance', intrinsic: 2, control: 1 },
      { name: 'Market & FX Risk', intrinsic: 2, control: 2 },
    ],
    branchManagers: ['Innocent Niyibizi', 'Sandrine Mukamurenzi', 'Kevin Mugiraneza', 'Alice Uwineza'],
  },
  {
    id: RWANDA_INST_IDS.imRw,
    seq: 208,
    code: 'IM-RW',
    legalName: 'I&M Bank (Rwanda) Plc',
    tradingName: 'I&M Bank Rwanda',
    registrationNumber: 'RDB-100000089',
    licenceNumber: 'BNR/CB/1963/001',
    legalForm: 'Public Limited Company',
    ownershipType: 'Public Listed',
    incorporation: iso(1963, 4, 24),
    licenceIssue: iso(1963, 5, 10),
    commencement: iso(1963, 6, 1),
    address: 'No. 9, KN 3 Avenue, Nyarugenge, Kigali, Rwanda',
    website: 'https://www.imbankgroup.com/rw',
    contactName: 'Benjamin Mutimura (Office)',
    liaisonName: 'Gisele Mutesi',
    team: TEAM_A,
    leadSupervisorId: '5a4b3c2d-1e0f-4a98-8776-6554433221a2',
    riskRating: 'Low',
    supervisoryRating: 1,
    portfolioStatus: 'Satisfactory',
    lastExam: iso(2026, 8, 5),
    openFindingsCount: 0,
    branches: 16,
    assetsMM: '874.30',
    onWatchlist: false,
    notes: 'Rwanda’s oldest commercial bank (est. 1963 as BCR), listed on the Rwanda Stock Exchange; strong corporate, wealth, and MSME banking.',
    logo: { bg: '#004B87', fg: '#FFFFFF', accent: '#00A9E0', monogram: 'IMR' },
    groupName: 'I&M Group Plc',
    groupId: 'GRP-IMG-RW',
    parentEntity: 'I&M Group Plc (Nairobi Securities Exchange listed)',
    consolidatedSupervision: 'Consolidated',
    groupExposureMM: '5890.00',
    groupNotes: 'Listed on RSE with strong institutional governance; regional consolidated oversight with CBK.',
    shareholders: [
      { name: 'I&M Group Plc (via BCR Investment Co.)', pct: '54.5', beneficial: false, related: ['I&M Bank Kenya Ltd', 'I&M Bank Tanzania Ltd', 'I&M Bank Uganda Ltd'] },
      { name: 'Afrinvest / Development Finance Institutions', pct: '25.5', beneficial: true },
      { name: 'Rwanda Stock Exchange Public Float', pct: '20.0', beneficial: false },
    ],
    fin: { assets: 752.0, car: 20.9, npl: 2.7, liq: 161.0, roa: 2.55, roe: 19.6, profit: 19.20, drift: 1.022 },
    camels: [
      { dimension: 'Capital Adequacy', composite: 1, rating: 'Low', trend: 'Stable', commentary: 'CAR above 21% well above BNR Tier 1 and total capital requirements.' },
      { dimension: 'Asset Quality', composite: 1, rating: 'Low', trend: 'Improving', commentary: 'NPL ratio below 2.5% with high-quality corporate and institutional borrowers.' },
      { dimension: 'Management', composite: 1, rating: 'Low', trend: 'Stable', commentary: 'Listed-company governance standards with independent audit and risk committees.' },
      { dimension: 'Earnings', composite: 1, rating: 'Low', trend: 'Improving', commentary: 'ROE approaching 20% driven by corporate lending and treasury income.' },
      { dimension: 'Liquidity', composite: 1, rating: 'Low', trend: 'Stable', commentary: 'LCR above 165% with stable institutional and retail deposit franchise.' },
      { dimension: 'Sensitivity to Market Risk', composite: 2, rating: 'Low', trend: 'Stable', commentary: 'Prudent interest-rate and FX risk limits monitored weekly by ALCO.' },
    ],
    raComposite: 1.5,
    raStatus: 'Completed',
    raDims: [
      { name: 'Credit Risk', intrinsic: 2, control: 1 },
      { name: 'Liquidity Risk', intrinsic: 1, control: 1 },
      { name: 'Operational & Cyber Risk', intrinsic: 2, control: 1 },
      { name: 'AML/CFT Risk', intrinsic: 2, control: 1 },
      { name: 'Governance & Compliance', intrinsic: 1, control: 1 },
      { name: 'Market & FX Risk', intrinsic: 2, control: 2 },
    ],
    branchManagers: ['Claude Bizimungu', 'Yvette Ingabire', 'Eric Rurangwa', 'Sonia Mukashema'],
  },
  {
    id: RWANDA_INST_IDS.ncbaRw,
    seq: 209,
    code: 'NCBA-RW',
    legalName: 'NCBA Bank Rwanda Plc',
    tradingName: 'NCBA Bank Rwanda',
    registrationNumber: 'RDB-100041205',
    licenceNumber: 'BNR/CB/2018/009',
    legalForm: 'Public Limited Company',
    ownershipType: 'Subsidiary of Foreign Group',
    incorporation: iso(2016, 11, 8),
    licenceIssue: iso(2018, 3, 22),
    commencement: iso(2018, 4, 16),
    address: 'Kigali Heights, KG 7 Avenue, Kimihurura, Kigali, Rwanda',
    website: 'https://rw.ncbagroup.com',
    contactName: 'Lina Higiro (Office)',
    liaisonName: 'Christian Kayitesi',
    team: TEAM_B,
    leadSupervisorId: '5a4b3c2d-1e0f-4a98-8776-6554433221a4',
    riskRating: 'Low',
    supervisoryRating: 2,
    portfolioStatus: 'Satisfactory',
    lastExam: iso(2026, 5, 11),
    openFindingsCount: 1,
    branches: 6,
    assetsMM: '318.90',
    onWatchlist: false,
    notes: 'Rwandan subsidiary of NCBA Group Plc; prominent in asset finance, corporate banking, and mobile nano-lending (MoKash with MTN Rwanda).',
    logo: { bg: '#0A2240', fg: '#FFFFFF', accent: '#00A859', monogram: 'NCB' },
    groupName: 'NCBA Group Plc',
    groupId: 'GRP-NCBA-RW',
    parentEntity: 'NCBA Group Plc (Nairobi Securities Exchange listed)',
    consolidatedSupervision: 'Consolidated',
    groupExposureMM: '6940.00',
    groupNotes: 'Digital banking and asset-finance leader across East Africa; CBK–BNR supervisory cooperation in place.',
    shareholders: [
      { name: 'NCBA Group Plc', pct: '100.0', beneficial: false, related: ['NCBA Bank Kenya Plc', 'NCBA Bank Uganda Ltd', 'NCBA Bank Tanzania Ltd'] },
    ],
    fin: { assets: 274.0, car: 18.8, npl: 3.4, liq: 147.0, roa: 2.05, roe: 17.2, profit: 5.62, drift: 1.023 },
    camels: [
      { dimension: 'Capital Adequacy', composite: 2, rating: 'Low', trend: 'Stable', commentary: 'CAR above 19% supports asset finance and digital credit expansion.' },
      { dimension: 'Asset Quality', composite: 2, rating: 'Low', trend: 'Stable', commentary: 'NPL ratio around 3.1%; automated digital credit scoring controls mobile loan arrears.' },
      { dimension: 'Management', composite: 2, rating: 'Low', trend: 'Improving', commentary: 'Agile digital-first management team with strong telecom partnership governance.' },
      { dimension: 'Earnings', composite: 2, rating: 'Low', trend: 'Improving', commentary: 'High-velocity digital lending and asset finance fees sustain ~18% ROE.' },
      { dimension: 'Liquidity', composite: 2, rating: 'Low', trend: 'Stable', commentary: 'LCR above 150% backed by digital savings pools and corporate deposits.' },
      { dimension: 'Sensitivity to Market Risk', composite: 2, rating: 'Low', trend: 'Stable', commentary: 'Short-tenor digital loan book limits interest-rate duration exposure.' },
    ],
    raComposite: 2.0,
    raStatus: 'Completed',
    raDims: [
      { name: 'Credit Risk', intrinsic: 3, control: 2 },
      { name: 'Liquidity Risk', intrinsic: 2, control: 2 },
      { name: 'Operational & Cyber Risk', intrinsic: 3, control: 2 },
      { name: 'AML/CFT Risk', intrinsic: 2, control: 2 },
      { name: 'Governance & Compliance', intrinsic: 2, control: 2 },
      { name: 'Market & FX Risk', intrinsic: 2, control: 2 },
    ],
    branchManagers: ['Jean-Luc Shyaka', 'Beatrice Uwamariya', 'David Rugamba', 'Ange Uwitonze'],
  },
]

export const RWANDA_BANKS: Institution[] = RWANDA_SEEDS.map((s) => ({
  id: s.id,
  code: s.code,
  legalName: s.legalName,
  tradingName: s.tradingName,
  registrationNumber: s.registrationNumber,
  licenceNumber: s.licenceNumber,
  licenceType: 'Commercial Banking Licence (BNR)',
  licenceStatus: 'Active',
  category: 'Commercial Bank',
  legalForm: s.legalForm,
  ownershipType: s.ownershipType,
  jurisdictionId: MBA,
  currency: 'RWF',
  region: 'Kigali',
  country: 'Rwanda',
  dates: {
    incorporation: s.incorporation,
    licenceIssue: s.licenceIssue,
    commencement: s.commencement,
  },
  registeredAddress: s.address,
  website: s.website,
  officialContact: {
    name: s.contactName,
    email: `compliance@${s.code.toLowerCase()}.rw.demo`,
    phone: `+250 788 300 ${String(s.seq).padStart(3, '0')}`,
  },
  regulatoryLiaison: {
    name: s.liaisonName,
    email: `regulatory@${s.code.toLowerCase()}.rw.demo`,
    phone: `+250 788 310 ${String(s.seq).padStart(3, '0')}`,
  },
  supervisory: {
    department: 'Banking Supervision Department',
    portfolio: 'Rwanda Commercial Banks (BNR)',
    leadSupervisorId: s.leadSupervisorId,
    leadSupervisorName: s.team.leadName,
    teamId: s.team.id,
    teamName: s.team.name,
  },
  riskRating: s.riskRating,
  supervisoryRating: s.supervisoryRating,
  portfolioStatus: s.portfolioStatus,
  status: 'Active',
  lastExaminationDate: s.lastExam,
  openFindingsCount: s.openFindingsCount,
  branchCount: s.branches,
  totalAssetsMM: s.assetsMM,
  onWatchlist: s.onWatchlist,
  notes: s.notes,
  logo: s.logo,
  createdAt: iso(2024, 1, 15) + 'T09:00:00Z',
  updatedAt: iso(2026, 11, 18) + 'T10:00:00Z',
}))

export const RWANDA_INSTITUTION_GROUPS: InstitutionGroup[] = RWANDA_SEEDS.map((s, idx) => ({
  id: demoUuid(2, 201 + idx),
  name: s.groupName,
  identifier: s.groupId,
  parentEntity: s.parentEntity,
  jurisdictionId: MBA,
  consolidatedSupervision: s.consolidatedSupervision,
  memberInstitutionIds: [s.id],
  groupExposureMM: s.groupExposureMM,
  riskRating: s.riskRating,
  leadSupervisorName: s.team.leadName,
  notes: s.groupNotes,
}))

let shCounter = 201
export const RWANDA_SHAREHOLDERS: Shareholder[] = RWANDA_SEEDS.flatMap((s) =>
  s.shareholders.map((item) => ({
    id: demoUuid(3, shCounter++),
    institutionId: s.id,
    name: item.name,
    ownershipPct: item.pct,
    beneficialOwner: item.beneficial,
    relatedEntities: item.related ?? [],
  })),
)

let docCounter = 201
export const RWANDA_DOCUMENTS: InstitutionDocument[] = RWANDA_SEEDS.flatMap((s) => [
  {
    id: demoUuid(4, docCounter++),
    institutionId: s.id,
    category: 'Licence',
    title: `BNR Commercial Banking Licence — ${s.tradingName} (certified copy)`,
    version: 'v2',
    uploadedDate: iso(2025, 3, 10),
    confidentiality: 'Internal',
    uploader: s.contactName,
  },
  {
    id: demoUuid(4, docCounter++),
    institutionId: s.id,
    category: 'Financial Statements',
    title: `Q3 2026 Audited Prudential Financial Statements — ${s.tradingName}`,
    version: 'v1',
    uploadedDate: iso(2026, 10, 29),
    confidentiality: 'Confidential',
    uploader: s.liaisonName,
  },
  {
    id: demoUuid(4, docCounter++),
    institutionId: s.id,
    category: 'Governance',
    title: `Board Charter, ICAAP & Risk Appetite Framework (2026)`,
    version: 'v3',
    uploadedDate: iso(2026, 5, 18),
    confidentiality: 'Confidential',
    uploader: s.liaisonName,
  },
])

let dimCounter = 201
export const RWANDA_RATING_DIMENSIONS: RatingDimension[] = RWANDA_SEEDS.flatMap((s) =>
  s.camels.map((c) => ({
    id: demoUuid(5, dimCounter++),
    institutionId: s.id,
    dimension: c.dimension,
    composite: c.composite,
    rating: c.rating,
    trend: c.trend,
    lastAssessed: iso(2026, 9, 30),
    commentary: c.commentary,
  })),
)

export const RWANDA_FIN_BASELINES: Record<
  string,
  { assets: number; car: number; npl: number; liq: number; roa: number; roe: number; profit: number; drift: number }
> = Object.fromEntries(RWANDA_SEEDS.map((s) => [s.id, s.fin]))

let actCounter = 201
export const RWANDA_ACTIVITY_EVENTS: ActivityEvent[] = RWANDA_SEEDS.flatMap((s) => [
  {
    id: demoUuid(7, actCounter++),
    institutionId: s.id,
    type: 'assessment',
    title: `2026 CAMELS & Risk Profile review — ${s.tradingName}`,
    detail: `Composite supervisory rating C${s.supervisoryRating} (${s.riskRating} risk) confirmed following Q3 2026 prudential returns.`,
    actor: s.team.leadName,
    at: iso(2026, 11, 14) + 'T11:30:00Z',
  },
  {
    id: demoUuid(7, actCounter++),
    institutionId: s.id,
    type: 'return',
    title: `Q3 2026 Prudential Return accepted — ${s.code}`,
    detail: `Capital adequacy, asset quality, and liquidity ratios validated within BNR supervisory thresholds.`,
    actor: s.liaisonName,
    at: iso(2026, 10, 30) + 'T15:00:00Z',
  },
])

export const RWANDA_RISK_ASSESSMENTS: RiskAssessment[] = RWANDA_SEEDS.map((s, idx) => ({
  id: demoUuid(25, 201 + idx),
  institutionId: s.id,
  year: 2026,
  status: s.raStatus,
  overallRisk: s.riskRating,
  compositeScore: s.raComposite,
  assessedByName: s.team.leadName,
  dueDate: isoDay(20 + idx * 3),
  completedDate: s.raStatus === 'Completed' ? iso(2026, 9, 25) : undefined,
  dimensions: s.raDims.map((d) => ({
    ...d,
    rating: (d.intrinsic >= 4 ? 'High' : d.intrinsic === 3 ? 'Medium' : 'Low') as RiskRating,
  })),
}))

export const RWANDA_BRANCH_SEEDS: Record<
  string,
  { count: number; regions: string[]; managers: string[]; riskMix: RiskRating[] }
> = Object.fromEntries(
  RWANDA_SEEDS.map((s) => [
    s.id,
    {
      count: Math.min(s.branches, 6),
      regions: ['Kigali', 'Huye', 'Musanze', 'Rubavu', 'Nyagatare', 'Muhanga'],
      managers: s.branchManagers,
      riskMix: [s.riskRating, 'Low', 'Low', s.riskRating, 'Low', 'Low'],
    },
  ]),
)
