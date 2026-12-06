// UKSSC partner societies and affiliated organisations, as listed on theukssc.co.uk
// (src/content/pages/partner-societies.md in the UKSSC website project), copied 25 Nov 2026.
// Used by the public pages; signed-in pages read societies from Supabase.

export type PartnerSociety = { name: string; href?: string };
export type PartnerRegion = { region: string; societies: PartnerSociety[] };

export const partnerRegions: PartnerRegion[] = [
  {
    "region": "Greater London",
    "societies": [
      {
        "name": "Goldsmiths Singapore Society",
        "href": "https://gsssingsoc.wixsite.com/goldsmiths/about"
      },
      {
        "name": "Imperial College Singapore Society",
        "href": "https://www.imperialcollegeunion.org/activities/a-to-z/singapore"
      },
      {
        "name": "King's College London Singapore Society",
        "href": "https://www.kclsingsoc.com/"
      },
      {
        "name": "London School of Economics and Political Science Singapore Society",
        "href": "https://lsesingsoc.wixsite.com/lsesingsoc"
      },
      {
        "name": "School of Oriental and African Studies Singapore Society",
        "href": "https://www.facebook.com/soassingsoc"
      },
      {
        "name": "Queen Mary Singapore Society",
        "href": "https://www.qmsu.org/organisation/6833/"
      },
      {
        "name": "University College London Singapore Society",
        "href": "https://studentsunionucl.org/clubs-societies/singapore-society"
      }
    ]
  },
  {
    "region": "The South",
    "societies": [
      {
        "name": "Cambridge University Malaysia and Singapore Association",
        "href": "https://cumsa.org/"
      },
      {
        "name": "Oxford University Malaysian and Singaporean Students’ Association",
        "href": "https://www.oumssa.org/"
      },
      {
        "name": "University of Bristol Malaysian and Singaporean Students' Association",
        "href": "https://www.bristolsu.org.uk/groups/mssa-malaysian-and-singaporean-students-association-264a"
      },
      {
        "name": "University of Exeter Singapore Society",
        "href": "https://uoesingaporesociet.wixsite.com/website"
      },
      {
        "name": "University of Southampton Singapore Society",
        "href": "https://www.susu.org/groups/singsoc"
      },
      {
        "name": "University of Surrey Singapore Society",
        "href": "https://www.facebook.com/surreysingsoc/"
      },
      {
        "name": "University of Sussex Malaysian, Bruneian & Singaporean Society",
        "href": "https://www.facebook.com/groups/usmbssoc/"
      }
    ]
  },
  {
    "region": "The Midlands",
    "societies": [
      {
        "name": "Loughborough Students Union Malaysian & Singaporean Society",
        "href": "https://www.facebook.com/groups/lsumss/"
      },
      {
        "name": "University of Birmingham Singapore Society",
        "href": "https://www.facebook.com/groups/uobsingsoc/"
      },
      {
        "name": "University of Leicester Singapore Society",
        "href": "https://www.facebook.com/groups/UniLeicSingSoc/"
      },
      {
        "name": "University of Nottingham Singapore Society",
        "href": "https://www.facebook.com/groups/uonsingsoc/"
      },
      {
        "name": "University of Sheffield Singapore Society",
        "href": "https://www.facebook.com/groups/sheffieldsingaporesociety/"
      },
      {
        "name": "University of Warwick Singapore Society",
        "href": "https://warwicksingsoc.wixsite.com/wearewarwicksg"
      }
    ]
  },
  {
    "region": "The North",
    "societies": [
      {
        "name": "Durham University Singapore Society",
        "href": "https://www.facebook.com/groups/durhamunisingsoc/"
      },
      {
        "name": "Leeds Malaysian & Singaporean Society (MASSoc)",
        "href": "https://www.facebook.com/luu.massoc/"
      },
      {
        "name": "Newcastle University Singapore Students’ Society",
        "href": "https://www.facebook.com/groups/newcastlesingaporesociety/"
      },
      {
        "name": "Singapore Students’ Society of Manchester",
        "href": "https://www.facebook.com/SSSMUK/"
      },
      {
        "name": "University of Lancaster Singapore Society",
        "href": "https://www.facebook.com/LUSingaporeSociety/"
      },
      {
        "name": "University of York Singapore Society",
        "href": "https://uoysingsoc.wixsite.com/uoysingapore"
      }
    ]
  },
  {
    "region": "Scotland & Northern Ireland",
    "societies": [
      {
        "name": "Edinburgh University Singapore Students’ Society",
        "href": "https://www.facebook.com/groups/edinburghuniversitysingaporesociety/"
      },
      {
        "name": "Glasgow University Singapore Society",
        "href": "https://www.facebook.com/GUSingSoc/"
      },
      {
        "name": "Robert Gordon University Malaysian, Bruneian & Singaporean Society"
      },
      {
        "name": "Singaporeans of Queen’s University Belfast",
        "href": "https://www.facebook.com/belfastsingsoc/"
      },
      {
        "name": "University of St Andrews Singapore Society",
        "href": "https://www.yourunion.net/activities/societies/explore/singapore/API/"
      },
      {
        "name": "University of Aberdeen Singapore Society"
      },
      {
        "name": "University of Dundee Singapore Society",
        "href": "https://www.facebook.com/dundeesingsoc/"
      }
    ]
  },
  {
    "region": "Affiliated Student Organisations",
    "societies": [
      {
        "name": "Dunman High School Youth Alumni, UK",
        "href": "https://www.facebook.com/DHSYA/"
      },
      {
        "name": "Rafflesians Unite",
        "href": "https://www.facebook.com/RafflesiansUnite/"
      },
      {
        "name": "Singapore Medical Society Ireland",
        "href": "https://smsireland.org/"
      },
      {
        "name": "Singapore Medical Society of the United Kingdom",
        "href": "https://www.smsuk.com/"
      },
      {
        "name": "Singapore United Kingdom Association",
        "href": "https://suka.org/home/"
      },
      {
        "name": "United Kingdom Singapore Law Students Society",
        "href": "https://www.facebook.com/groups/ukslss/"
      },
      {
        "name": "Hwa Chong Overseas Support Group (UK)"
      }
    ]
  }
];

export const partnerCount = partnerRegions.reduce((total, r) => total + r.societies.length, 0);
