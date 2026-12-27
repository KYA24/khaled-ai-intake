import React from 'react';
import { Heading, Text } from '@chakra-ui/react';
import { ArrowRight, Download } from 'lucide-react';
import Markdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { trackSite } from './siteAnalytics.js';
import markdown from '../public/assets/linkedin-profile-builder/SKILL.md?raw';

export const linkedinRoute = '#/skills/linkedin-profile-builder';
export const linkedinTitle = 'بناء بروفايل لينكدإن';
const assets = `${import.meta.env.BASE_URL}assets/`;
export const linkedinZip = `${assets}linkedin-profile-builder.zip`;

export function LinkedInDetail() {
  return <main id="main" className="detail wrap">
    <a href="#/skills" className="back-link"><ArrowRight size={16} /> رجوع للمهارات</a>
    <div className="detail-title">
      <div><Text className="marker eyebrow">محتوى المهارة</Text><Heading as="h1">{linkedinTitle}</Heading></div>
      <a className="action solid" href={linkedinZip} download onClick={() => trackSite('site_skill_download')}><Download size={17} /> تنزيل المهارة</a>
    </div>
    <Text className="lead">تحدد وش تحط في كل قسم، وتسألك عن أثر شغلك والأرقام اللي تقدر تثبتها، وتصيغ البروفايل بالعربي أو الإنجليزي على حسب مجالك والوظيفة اللي تستهدفها.</Text>
    <nav className="detail-links" aria-label="ملفات المهارة">
      <a href={`${assets}linkedin-profile-builder/SKILL.md`}>SKILL.md</a>
    </nav>
    <article className="markdown" id="markdown" dir="ltr" lang="en" aria-label="SKILL.md">
      <Markdown remarkPlugins={[remarkGfm]} components={{ h1: 'h2', a: ({ href, children }) => <a href={href?.startsWith('references/') ? `${assets}linkedin-profile-builder/${href}` : href}>{children}</a> }}>{markdown.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n+/, '')}</Markdown>
    </article>
  </main>;
}
