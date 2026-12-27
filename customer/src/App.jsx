import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, MotionConfig, motion, useReducedMotion } from 'framer-motion';
import { Badge, Box, Button, Field, Flex, Heading, Input, Text, Textarea } from '@chakra-ui/react';
import {
  ArrowDown, ArrowDownLeft, ArrowLeft, ArrowRight, ArrowUpLeft, BookOpenText, ChevronDown,
  Check, Download, Layers3, MessageCircle, PenLine, Search, X,
} from 'lucide-react';
import Markdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Magnetic, Reveal } from './motion.jsx';
import { Testimonials } from './Testimonials.jsx';
import { buildRequest, consultationAreas, serviceScopes, services, submitRequest } from './intake.js';
import { trackSite } from './siteAnalytics.js';
import skillMarkdown from './SKILL.md?raw';
import { LinkedInDetail, linkedinRoute, linkedinTitle, linkedinZip } from './LinkedInDetail.jsx';

const asset = (name) => `${import.meta.env.BASE_URL}assets/${name}`;
const skillSource = 'https://github.com/KYA24/visual-platform-guide';
const libraryRoute = '#/skills';
const detailRoute = '#/skills/visual-platform-guide';
const skillZip = asset('visual-platform-guide.zip');
const serviceIcons = { consultation: MessageCircle, service: Layers3 };
const stars = Array.from({ length: 50 }, (_, index) => ({
  '--x': `${(index * 73.19 + 4) % 100}%`, '--y': `${(index * 47.63 + 7) % 100}%`,
  '--size': `${index % 11 === 0 ? 3 : index % 3 === 0 ? 2 : 1}px`,
  '--delay': `${-(index % 17)}s`, '--duration': `${14 + (index % 14)}s`,
  '--drift': `${index % 2 ? 13 : -13}px`,
}));

const normalize = (input) => input.normalize('NFKC').toLowerCase().replace(/[\u0640\u064B-\u065F\u0670]/g, '')
  .replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/[\s_–—-]+/g, ' ').trim();
const library = [{
  id: 'linkedin-profile-builder',
  title: linkedinTitle,
  description: 'رتّب خبراتك واكتب بروفايلك بالعربي أو الإنجليزي.',
  href: linkedinRoute,
  keywords: normalize('لينكد إن لينكدإن لنكد ان لنكدن linkedin linkedin profile builder بروفايل خبرات نبذة عنوان'),
}, {
  id: 'visual-platform-guide',
  title: 'دليل الأنظمة',
  description: 'توثيق الواجهات بخطوات مصوّرة.',
  href: detailRoute,
  keywords: normalize('دليل الأنظمة دليل مصور مهارة توثيق شرح واجهة منصة تصميم hackathon guide visual-platform-guide skill skills'),
}];

function Action({ children, variant = 'outline', ...props }) {
  return <Button className={`action ${variant}`} {...props}>{children}</Button>;
}

function Chip({ small = false }) {
  return <Magnetic className={`chip-stage${small ? ' chip-small' : ''}`} innerClassName="chip-magnet" strength={17} aria-hidden="true">
    <div className="chip-halo" />
    <div className="chip-orbit" />
    <div className="chip-float">
      <div className="chip-object">
        <div className="chip-base" />
        <div className="chip-body">
          {['north', 'east', 'south', 'west'].map((edge) => <span key={edge} className={`pins ${edge}`}>{Array.from({ length: 8 }, (_, i) => <i key={i} />)}</span>)}
          <span className="chip-border" />
          <span className="chip-face"><span className="chip-word">SKILL</span><i /><i /><i /><i /></span>
        </div>
      </div>
    </div>
  </Magnetic>;
}

function Header({ detail, libraryPage, onRequest, onTestimonials }) {
  return <header className="topbar wrap">
    <a href="#top" className="identity" aria-label="خالد العتيق، الرئيسية">
      <Magnetic as="span" strength={4}><img src={asset('khaled-tiktok.webp')} width="40" height="40" alt="صورة خالد العتيق من تيك توك" /></Magnetic>
      <span>خالد العتيق</span>
    </a>
    <nav aria-label="التنقل الرئيسي">
      <a href="#top" aria-current={detail || libraryPage ? undefined : 'page'}>الرئيسية</a>
      {!detail && !libraryPage && <a href={libraryRoute}>مكتبة المهارات</a>}
      {!detail && <a href="#testimonials" onClick={onTestimonials}>تجارب العملاء</a>}
      <a href="#request" onClick={(event) => { event.preventDefault(); onRequest(); }}>طلب خدمة</a>
    </nav>
  </header>;
}

function Welcome({ onRequest }) {
  return <section className="welcome wrap" aria-labelledby="welcome-title">
    <div className="welcome-main">
      <div className="identity welcome-identity">
        <Magnetic as="span" strength={4}><img src={asset('khaled-tiktok.webp')} width="40" height="40" alt="صورة خالد العتيق" /></Magnetic>
        <span>خالد العتيق</span>
      </div>
      <Heading as="h1" id="welcome-title">حياك <em>الله!</em></Heading>
      <p className="welcome-question">سم، وش بغيت؟</p>
      <div className="welcome-actions">
        <a href="#request" className="action solid welcome-action" onClick={(event) => { event.preventDefault(); onRequest(); }}>
          <span><strong>طلب خدمة</strong><small>خلّنا نبدأ باحتياجك</small></span><ArrowLeft size={21} aria-hidden="true" />
        </a>
        <a href={libraryRoute} className="action outline welcome-action">
          <span><strong>مكتبة المهارات</strong><small>تصفّح المهارات المتاحة</small></span><BookOpenText size={20} aria-hidden="true" />
        </a>
      </div>
    </div>
    <Testimonials compact />
  </section>;
}

function Hero() {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const input = useRef(null);
  const reduced = useReducedMotion();
  const terms = normalize(query);
  const results = library.filter(({ keywords }) => !terms || terms.split(' ').every((term) => keywords.includes(term)));

  function closeLibrary() {
    input.current?.focus();
    setOpen(false);
  }

  return <>
    <section className="hero wrap" id="skill-library" aria-labelledby="hero-title">
      <Reveal><Chip /></Reveal>
      <Reveal delay={0.05}><Heading as="h1" id="hero-title">ابحث عن <em>مهارة</em></Heading></Reveal>
      <Reveal className="search-block" delay={0.1}>
        <div className="library-search" onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
        }} onKeyDown={(event) => {
          if (event.key === 'Escape' && open) { event.preventDefault(); closeLibrary(); }
        }}>
          <form className="search-form" role="search" onSubmit={(event) => { event.preventDefault(); setOpen(true); }}>
            <div className="search-field"><Search size={19} aria-hidden="true" />
              <Input ref={input} type="search" aria-label="اسم المهارة" aria-controls="skill-library-panel" value={query}
                onClick={() => setOpen(true)} onFocus={() => setOpen(true)}
                onChange={(event) => { setQuery(event.target.value); setOpen(true); }}
                placeholder="اكتب اسم المهارة أو الدليل" autoComplete="off" />
            </div>
            <Action type="submit" variant="solid" aria-expanded={open} aria-controls="skill-library-panel">ابحث <ChevronDown size={17} /></Action>
          </form>
          <div id="skill-library-panel" className="library-region" inert={!open}>
            <AnimatePresence initial={false}>
              {open && <motion.div className="library-transition" initial={reduced ? false : { height: 0, opacity: 0, y: -7 }}
                animate={{ height: 'auto', opacity: 1, y: 0 }} exit={{ height: 0, opacity: 0, y: -7 }}
                transition={{ duration: reduced ? 0 : 0.26, ease: [0.2, 0.7, 0.25, 1] }}>
                <div className="library-panel">
                  <div className="library-heading">
                    <Heading as="h2">{terms ? 'نتائج البحث' : 'مكتبة المهارات'}</Heading>
                    <button className="icon-button" type="button" aria-label="إغلاق المكتبة" onClick={closeLibrary}><X size={17} /></button>
                  </div>
                  <div aria-live="polite" aria-atomic="true" className="sr-only">{results.length ? `عدد المهارات المطابقة: ${results.length}` : 'ما لقينا مهارات مطابقة'}</div>
                  {results.length ? <ul>{results.map((skill) => <li key={skill.id}>
                    <a className="library-option" href={skill.href}><Layers3 size={19} />
                      <span><strong>{skill.title}</strong><small>{skill.description}</small></span><ArrowLeft size={16} />
                    </a>
                  </li>)}</ul> : <Text className="library-empty">ما لقينا مهارة بهذا الاسم. جرّب «لينكدإن» أو «دليل الأنظمة».</Text>}
                </div>
              </motion.div>}
            </AnimatePresence>
          </div>
        </div>
      </Reveal>
    </section>
    <section className="latest wrap" id="latest" aria-labelledby="latest-title">
      <Reveal><Heading as="h2" id="latest-title" className="marker">آخر المهارات المنشورة</Heading></Reveal>
      <Reveal className="latest-track" distance={24}>
        <div className="latest-card" data-glow>
          <a href={linkedinRoute} className="latest-link"><span className="skill-icon"><Layers3 size={19} /></span><span>{linkedinTitle}</span><ArrowLeft size={15} className="latest-arrow" /></a>
          <a href={linkedinZip} download onClick={() => trackSite('site_skill_download')} className="latest-download" aria-label="تنزيل مهارة بناء بروفايل لينكدإن"><Download size={16} /><span>تنزيل</span></a>
        </div>
      </Reveal>
      <a className="next-link" href={linkedinRoute} aria-label="عرض تفاصيل أحدث مهارة"><ArrowDown size={16} /></a>
    </section>
  </>;
}

function Featured({ requestGuide }) {
  return <section className="featured wrap section-space" id="visual-platform-guide" aria-labelledby="skill-title">
    <div className="feature-content">
      <Reveal>
        <Text className="marker eyebrow">من المكتبة</Text>
        <Heading as="h2" id="skill-title">دليل <em>الأنظمة</em></Heading>
      </Reveal>
      <Reveal delay={0.06}>
        <Flex className="tags" gap="2" wrap="wrap">
          <Badge><PenLine size={13} /> تصميم</Badge><Badge><BookOpenText size={13} /> توثيق</Badge><Badge><Layers3 size={13} /> شرح واجهات</Badge>
        </Flex>
        <Text className="lead">حوّل واجهة أداتك إلى دليل مصوّر. كل خطوة بلقطة حقيقية، وسهم ورقم يوضحان للمستخدم وين يضغط وإيش يسوي بعدها.</Text>
      </Reveal>
      <Reveal delay={0.12}>
        <Flex className="actions" gap="3" wrap="wrap">
          <Action type="button" variant="solid" onClick={requestGuide}><Layers3 size={17} /> طلب تنفيذ</Action>
          <Action asChild><a href={detailRoute}><BookOpenText size={17} /> عرض المحتوى</a></Action>
        </Flex>
      </Reveal>
    </div>
    <Reveal className="feature-art" distance={26}><Chip small /></Reveal>
  </section>;
}

function Request({ active, choose, scope, chooseScope, showBack = false }) {
  const [submission, setSubmission] = useState({ state: 'idle' });
  const inFlight = useRef(false);
  const attempt = useRef(null);
  const panel = useRef(null);
  const service = services.find(({ id }) => id === active);
  const selectedScope = serviceScopes.find(({ id }) => id === scope);
  useEffect(() => { if (active) trackSite('site_request_type', active); }, [active]);
  const descriptionPrompt = active === 'service' && selectedScope ? selectedScope.prompt : service?.prompt;

  useEffect(() => {
    setSubmission({ state: 'idle' });
    if (active && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      panel.current?.animate([{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'translateY(0)' }], { duration: 680, easing: 'ease-out' });
    }
  }, [active]);

  async function send(event) {
    event.preventDefault();
    if (!service || inFlight.current || submission.state === 'sent') return;
    const form = event.currentTarget;
    let payload;
    try {
      payload = buildRequest(service, new FormData(form));
    } catch (error) {
      setSubmission({ state: 'error', message: error.message });
      return;
    }
    trackSite('site_request_attempt', active);
    const signature = JSON.stringify(payload);
    if (attempt.current?.signature !== signature) {
      attempt.current = { signature, id: crypto.randomUUID().replaceAll('-', '') };
    }
    inFlight.current = true;
    setSubmission({ state: 'sending' });
    try {
      await submitRequest(payload, attempt.current.id);
      trackSite('site_request_sent', active);
      form.reset();
      chooseScope('');
      setSubmission({ state: 'sent' });
    } catch {
      setSubmission({ state: 'error', message: 'ما قدرنا نؤكد وصول الطلب. بياناتك باقية؛ جرّب الإرسال مرة ثانية.' });
    } finally {
      inFlight.current = false;
    }
  }

  const sending = submission.state === 'sending';
  const sent = submission.state === 'sent';

  return <section className="request wrap section-space" id="request" aria-labelledby="request-title">
    {showBack && <a href="#top" className="back-link"><ArrowRight size={16} /> رجوع للرئيسية</a>}
    <div className="request-grid">
      <div className="request-main">
        <Reveal>
          <Heading as="h2" id="request-title">أبشر، <em>وش تحتاج؟</em></Heading>
          <Text className="lead">اختر بين الاستشارة أو الخدمة، وخلّنا نرتّب لك الموضوع.</Text>
        </Reveal>
        <Reveal delay={0.06}><fieldset className="service-picker" disabled={sending}>
          <legend className="sr-only">نوع الطلب</legend>
          {services.map(({ id, title }) => { const Icon = serviceIcons[id]; return <label key={id} className="service-choice" data-glow>
            <input type="radio" name="service" value={id} checked={active === id} onChange={() => choose(id)} />
            <span className="choice-body"><Icon size={23} /><strong>{title}</strong><span className="choice-check" aria-hidden="true"><Check size={11} /></span></span>
          </label>; })}
        </fieldset></Reveal>
        <div className={`form-reveal${service ? ' is-open' : ''}`} inert={!service}>
          <div className="form-clip">
            <Box ref={panel} className="request-panel" as="form" onSubmit={send} onChange={(event) => { if (submission.state === 'error') setSubmission({ state: 'idle' }); const { name, value } = event.target; if (value && ['serviceScope','area'].includes(name)) trackSite('site_request_scope', active); if (value && ['name','phone','description'].includes(name)) trackSite('site_request_details', active); }} aria-busy={sending}>
              <Heading as="h3" className="marker">تفاصيل طلبك</Heading>
              {service && <Text className="choice-hint">{service.hint}</Text>}
              <fieldset className="form-fields" disabled={sending || sent} inert={sent}>
                <Field.Root required><Field.Label>الاسم <Field.RequiredIndicator /></Field.Label><Input name="name" placeholder="اسمك الكامل" autoComplete="name" minLength={2} maxLength={120} required pattern=".*\S.*" /></Field.Root>
                <Field.Root required><Field.Label>رقم التواصل <Field.RequiredIndicator /></Field.Label><Input name="phone" type="tel" dir="ltr" placeholder="05XXXXXXXX" autoComplete="tel" maxLength={25} required /></Field.Root>
                {active === 'service' ? <Field.Root required><Field.Label htmlFor="service-scope">وش نوع الخدمة؟ <Field.RequiredIndicator /></Field.Label>
                  <div className="field-select">
                    <select id="service-scope" name="serviceScope" value={scope} onChange={(event) => chooseScope(event.target.value)} required>
                      <option value="">اختر نوع الخدمة</option>
                      {serviceScopes.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
                    </select>
                    <ChevronDown size={16} aria-hidden="true" />
                  </div>
                </Field.Root> : <Field.Root required><Field.Label htmlFor="request-area">وش مجال الاستشارة؟ <Field.RequiredIndicator /></Field.Label>
                  <div className="field-select">
                    <select id="request-area" name="area" defaultValue="" required>
                      <option value="">اختر المجال</option>
                      {consultationAreas.map((area) => <option key={area}>{area}</option>)}
                    </select>
                    <ChevronDown size={16} aria-hidden="true" />
                  </div>
                </Field.Root>}
                <fieldset className="priority-field"><legend>الأولوية</legend>
                  <div className="priority-options">
                    {['عادي', 'عاجل'].map((priority) => <label key={priority}>
                      <input type="radio" name="priority" value={priority} defaultChecked={priority === 'عادي'} />
                      <span>{priority}</span>
                    </label>)}
                  </div>
                </fieldset>
                <Field.Root required className="full-field"><Field.Label>وصف الطلب <Field.RequiredIndicator /></Field.Label><Textarea name="description" placeholder={descriptionPrompt} maxLength={5000} required onInput={(event) => event.currentTarget.setCustomValidity(event.currentTarget.value.trim() ? '' : 'اكتب وصف الطلب.')} /></Field.Root>
              </fieldset>
              <Flex gap="3" wrap="wrap" align="center" className="form-actions">
                {sent
                  ? <Action type="button" onClick={() => { attempt.current = null; setSubmission({ state: 'idle' }); }}>إرسال طلب آخر</Action>
                  : <Action variant="solid" type="submit" disabled={!service || sending}>{sending ? 'جاري إرسال طلبك…' : 'أرسل طلبك'} <ArrowDownLeft size={17} /></Action>}
                <Text role="status">{sent ? 'أبشر، وصل طلبك لخالد.' : ''}</Text>
              </Flex>
              {submission.state === 'error' && <Text className="request-error" role="alert">{submission.message}</Text>}
            </Box>
          </div>
        </div>
      </div>
      <Reveal className="request-art" distance={26}><Chip small /></Reveal>
    </div>
  </section>;
}

function SkillDetail({ requestGuide }) {
  const bareMarkdown = skillMarkdown.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n+/, '');
  const frontmatter = skillMarkdown.slice(0, skillMarkdown.indexOf('# Visual Platform Guide')).trim();
  return <main id="main" className="detail wrap">
    <a href={libraryRoute} className="back-link"><ArrowRight size={16} /> رجوع للمهارات</a>
    <div className="detail-title">
      <div><Text className="marker eyebrow">محتوى المهارة</Text><Heading as="h1">دليل <em>الأنظمة</em></Heading></div>
      <Flex className="actions" gap="3" wrap="wrap">
        <Action asChild variant="solid"><a href={skillZip} download onClick={() => trackSite('site_skill_download')}><Download size={17} /> تنزيل المهارة</a></Action>
        <Action onClick={requestGuide}><Layers3 size={17} /> طلب تنفيذ</Action>
      </Flex>
    </div>
    <nav className="detail-links" aria-label="محتويات دليل الأنظمة">
      <a href={`${detailRoute}/markdown`}><BookOpenText size={16} /> SKILL.md</a>
      <a href={`${detailRoute}/results`}><ArrowDown size={16} /> أمثلة النتائج</a>
      <a href={skillSource}><ArrowUpLeft size={16} /> المصدر</a>
    </nav>
    <article className="markdown" id="markdown" dir="ltr" lang="en" aria-label="SKILL.md">
      <pre>{frontmatter}</pre>
      <Markdown remarkPlugins={[remarkGfm]} components={{ h1: 'h2', a: ({ href, children }) => <a href={href && !/^(https?:|#)/i.test(href) ? `${skillSource}/blob/2f26d40cc4e42ce010fc05947c33c95e3dcbccd0/${href}` : href}>{children}</a> }}>{bareMarkdown}</Markdown>
    </article>
    <section className="example" id="results" aria-labelledby="results-title">
      <Text className="marker eyebrow">أمثلة النتائج</Text>
      <Heading as="h2" id="results-title">منصة <em>الهاكاثونات</em></Heading>
      <Text className="lead">١. من القائمة الجانبية، اختر «الهاكاثونات» لعرض قائمة الفعاليات في مساحة العمل.</Text>
      <a className="example-image" href={asset('hackathon-events.png')} target="_blank" rel="noreferrer" aria-label="فتح لقطة منصة الهاكاثونات بالحجم الكامل">
        <Magnetic strength={5}><img src={asset('hackathon-events.png')} width="1280" height="900" alt="واجهة منصة الهاكاثونات ببيانات العرض، مع تحديد خيار الهاكاثونات في القائمة الجانبية" /></Magnetic>
      </a>
      <Text className="example-caption">لقطة من الدليل الفعلي باستخدام بيانات العرض. اضغط على اللقطة لفتحها بحجمها الكامل.</Text>
    </section>
  </main>;
}

export default function App() {
  const [hash, setHash] = useState(window.location.hash);
  const [active, setActive] = useState('');
  const [scope, setScope] = useState('');
  const activeDetail = [detailRoute, linkedinRoute].find(route => hash === route || hash.startsWith(`${route}/`));
  const detail = Boolean(activeDetail);
  const linkedinDetail = activeDetail === linkedinRoute;
  const libraryPage = hash === libraryRoute;
  const requestPage = hash === '#request';
  useEffect(() => {
    trackSite('site_visit');
    trackSite(detail ? 'site_skill_detail' : libraryPage ? 'site_library' : requestPage ? 'site_request_open' : 'site_home');
  }, [detail, libraryPage, requestPage]);

  useEffect(() => {
    const change = () => setHash(window.location.hash);
    window.addEventListener('hashchange', change);
    return () => window.removeEventListener('hashchange', change);
  }, []);

  useEffect(() => {
    document.title = detail ? `${linkedinDetail ? linkedinTitle : 'دليل الأنظمة'} | خالد العتيق` : libraryPage ? 'مكتبة المهارات | خالد العتيق' : requestPage ? 'طلب خدمة | خالد العتيق' : 'خالد العتيق | مهارات وخدمات';
    const id = detail ? hash.slice(activeDetail.length + 1) : hash.slice(1);
    const target = id ? document.getElementById(id) : null;
    if (detail && target) target.scrollIntoView();
    else if (detail || libraryPage || requestPage) window.scrollTo({ top: 0, behavior: 'instant' });
    else if (target) target.scrollIntoView();
  }, [activeDetail, detail, hash, libraryPage, linkedinDetail, requestPage]);

  function navigate(nextHash) {
    const normalized = nextHash.startsWith('#') ? nextHash : `#${nextHash}`;
    setHash(normalized);
    try {
      if (window.location.hash !== normalized) window.location.hash = normalized;
    } catch {}
  }

  function openRequest() {
    if (hash === '#request') window.scrollTo({ top: 0, behavior: 'smooth' });
    else navigate('#request');
  }

  function requestService() {
    openRequest();
  }

  function requestGuide() {
    setActive('service');
    setScope('skill');
    openRequest();
  }

  function scrollToTestimonials(event) {
    const target = document.getElementById('testimonials');
    if (target) {
      event.preventDefault();
      trackSite('site_testimonials');
      target.scrollIntoView({ behavior: 'smooth' });
    }
  }

  function handleInternalLink(event) {
    if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const link = event.target.closest('a[href^="#"]');
    if (!link) return;
    const href = link.getAttribute('href');
    if (!href) return;
    event.preventDefault();
    if (href === '#top') {
      navigate('#top');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    navigate(href);
  }

  function glow(event) {
    if (event.pointerType !== 'mouse') return;
    const target = event.target.closest('[data-glow]');
    if (!target) return;
    const bounds = target.getBoundingClientRect();
    target.style.setProperty('--pointer-x', `${event.clientX - bounds.left}px`);
    target.style.setProperty('--pointer-y', `${event.clientY - bounds.top}px`);
  }

  return <MotionConfig reducedMotion="user"><Box className="site" id="top" onPointerMove={glow} onClick={handleInternalLink}>
    <div className="starlight" aria-hidden="true">{stars.map((style, i) => <i key={i} style={style} />)}</div>
    <a className="skip" href={detail ? `${activeDetail}/markdown` : '#main'}>تخطّ إلى المحتوى</a>
    {(detail || libraryPage || requestPage) && <Header detail={detail} libraryPage={libraryPage} onRequest={requestService} onTestimonials={scrollToTestimonials} />}
    {detail ? (linkedinDetail ? <LinkedInDetail /> : <SkillDetail requestGuide={requestGuide} />) : requestPage ? <main id="main">
      <Request active={active} choose={setActive} scope={scope} chooseScope={setScope} showBack />
      <Testimonials compact />
    </main> : libraryPage ? <main id="main">
      <Hero /><Featured requestGuide={requestGuide} /><Request active={active} choose={setActive} scope={scope} chooseScope={setScope} />
      <Testimonials compact />
    </main> : <main id="main"><Welcome onRequest={requestService} /></main>}
    <footer className="footer wrap"><span>خالد العتيق</span><a href={detail ? libraryRoute : '#testimonials'} onClick={detail ? undefined : scrollToTestimonials}>{detail ? 'مكتبة المهارات' : 'تجارب العملاء'}</a></footer>
  </Box></MotionConfig>;
}
