export interface TeamMember {
  name: string;
  formalName: string;
  eNumber: string;
  email: string;
  cnUrl: string;
  cnCode: string;
  initials: string;
  accent: string;
}

export const TEAM_MEMBERS: TeamMember[] = [
  {
    name: 'Dinith Kariyawasam',
    formalName: 'K.P.W.D.R. Kariyawasam',
    eNumber: 'E/22/182',
    email: 'e22182@eng.pdn.ac.lk',
    cnUrl: 'https://www.thecn.com/KK1843',
    cnCode: 'KK1843',
    initials: 'DK',
    accent: '#00d4ff',
  },
  {
    name: 'Rameesha Prathapasinghe',
    formalName: 'H.R. Prathapasinghe',
    eNumber: 'E/22/291',
    email: 'e22291@eng.pdn.ac.lk',
    cnUrl: 'https://www.thecn.com/HP639',
    cnCode: 'HP639',
    initials: 'RP',
    accent: '#10b981',
  },
  {
    name: 'Gayumi Wimalaweera',
    formalName: 'G.G.K. Wimalaweera',
    eNumber: 'E/22/449',
    email: 'e22449@eng.pdn.ac.lk',
    cnUrl: 'https://www.thecn.com/GW437',
    cnCode: 'GW437',
    initials: 'GW',
    accent: '#818cf8',
  },
  {
    name: 'Chamudika Yagabamunu',
    formalName: 'Y.M.C.J. Yagabamunu',
    eNumber: 'E/22/452',
    email: 'e22452@eng.pdn.ac.lk',
    cnUrl: 'https://www.thecn.com/YY705',
    cnCode: 'YY705',
    initials: 'CY',
    accent: '#f59e0b',
  },
];

export const SUPERVISOR = {
  name: 'Ms. Yasodha Vimukthi',
  title: 'Project Supervisor',
  department: 'Department of Computer Engineering',
  institution: 'Faculty of Engineering, University of Peradeniya',
  email: 'yasodhav@eng.pdn.ac.lk',
};

export const PROJECT_LINKS = {
  repo: 'https://github.com/cepdnaclk/e22-3yp-fes-foot-drop-orthosis',
  livePage: 'https://cepdnaclk.github.io/e22-3yp-fes-foot-drop-orthosis/',
  portal: 'https://projects.ce.pdn.ac.lk/',
  department: 'https://ce.pdn.ac.lk/',
  university: 'https://eng.pdn.ac.lk/',
};
