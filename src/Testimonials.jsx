import React, { useEffect, useRef, useState } from 'react';
import { Heading, Text } from '@chakra-ui/react';
import { ArrowLeft, ArrowRight, Maximize2, Pause, Play, X } from 'lucide-react';
import { useInView, useReducedMotion } from 'framer-motion';
import { Magnetic, Reveal } from './motion.jsx';

const feedback = [
  'رسالة Danyah بتاريخ ٣٠ سبتمبر: تحديد الخطوات الأولى واختيار المسار.',
  'رسالة Sara بتاريخ ٢٦ سبتمبر: شكر على الاستشارة والتوجيهات.',
  'رسالة بتاريخ ٢٥ سبتمبر: تطبيق الذكاء الاصطناعي في المشاريع والهاكاثونات.',
  'رسالة Khalid Ahmed بتاريخ ٢١ سبتمبر: توضيح خيارات التخصص والخطوة المقبلة.',
  'رسالة بسمه العواجي بتاريخ ٢١ سبتمبر: فهم أساسيات الفكرة وكيفية البدء.',
  'رسالة بتاريخ ١٩ سبتمبر: شرح المشكلة والمساعدة على حلّها.',
  'رسالة Hanen بتاريخ ١٨ سبتمبر: اكتشاف نقاط جديدة في جلسة الاستشارة.',
].map((alt, index) => ({ alt, src: `${import.meta.env.BASE_URL}assets/client-${index + 1}.webp` }));

const rows = [feedback.slice(0, 4), feedback.slice(4)];

function FeedbackRow({ messages, reverse, running, reduced, rowRef, onShow }) {
  const copies = useRef(null);

  useEffect(() => {
    if (!running || !rowRef.current || !copies.current) return;
    const view = rowRef.current;
    const duplicate = copies.current;
    let period = duplicate.offsetLeft;
    let position = view.scrollLeft % period;
    let lastTime;
    let frame;

    const observer = new ResizeObserver(() => { period = duplicate.offsetLeft; });
    observer.observe(view);
    function advance(time) {
      if (lastTime !== undefined && period > 0) {
        const step = Math.min(time - lastTime, 48) * (reverse ? -0.027 : 0.025);
        position = (position + step + period) % period;
        view.scrollLeft = position;
      }
      lastTime = time;
      frame = requestAnimationFrame(advance);
    }
    frame = requestAnimationFrame(advance);
    return () => { cancelAnimationFrame(frame); observer.disconnect(); };
  }, [reverse, rowRef, running]);

  return <div ref={rowRef} dir="ltr" className="feedback-row" aria-label={reverse ? 'الصف الثاني' : 'الصف الأول'} tabIndex={0}>
    {[false, ...(!reduced ? [true] : [])].map((duplicate) => <div key={String(duplicate)}
      ref={duplicate ? copies : undefined} className="feedback-group" aria-hidden={duplicate || undefined}>
      {messages.map((message) => <button key={message.src} className="feedback-card" type="button"
        tabIndex={duplicate ? -1 : undefined} onClick={() => onShow(message)} aria-label={`${message.alt} افتح الرسالة كاملة`}>
        <Magnetic strength={5} className="feedback-photo">
          <img src={message.src} alt="" loading="lazy" />
        </Magnetic>
        <span className="expand-message" aria-hidden="true"><Maximize2 size={14} /></span>
      </button>)}
    </div>)}
  </div>;
}

export function Testimonials({ compact = false }) {
  const sectionRef = useRef(null);
  const first = useRef(null);
  const second = useRef(null);
  const dialog = useRef(null);
  const closeButton = useRef(null);
  const onScreen = useInView(sectionRef, { amount: 0.13 });
  const reduced = useReducedMotion();
  const [paused, setPaused] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [selected, setSelected] = useState(null);

  useEffect(() => {
    if (selected) {
      if (!dialog.current.open) dialog.current.showModal();
      closeButton.current.focus();
    } else if (dialog.current.open) {
      dialog.current.close();
    }
  }, [selected]);

  function moveRows(direction) {
    setPaused(true);
    for (const ref of [first, second]) {
      const row = ref.current;
      const step = row.querySelector('.feedback-card').offsetWidth + 16;
      const max = row.scrollWidth - row.clientWidth;
      const next = row.scrollLeft + step * direction;
      row.scrollTo({ left: row.scrollLeft <= 1 && direction < 0 ? max : row.scrollLeft >= max - 1 && direction > 0 ? 0 : next,
        behavior: reduced ? 'instant' : 'smooth' });
    }
  }

  return <section className={"feedback wrap section-space" + (compact ? " feedback-compact" : "")} id="testimonials" aria-labelledby="feedback-title" ref={sectionRef}>
    <Reveal className="feedback-head">
      <div>
        <Text className="marker eyebrow">من رسائل العملاء</Text>
        <Heading as="h2" id="feedback-title">تجارب <em>العملاء</em></Heading>
        <Text className="lead">رسائل من عملاء بعد جلسات الاستشارة.</Text>
      </div>
      <div className="feedback-controls" aria-label="التحكم بتجارب العملاء">
        <button type="button" className="icon-button" aria-label="حرّك الرسائل لليمين" onClick={() => moveRows(-1)}><ArrowRight size={17} /></button>
        <button type="button" className="icon-button" aria-label="حرّك الرسائل لليسار" onClick={() => moveRows(1)}><ArrowLeft size={17} /></button>
        {!reduced && <button type="button" className="icon-button" aria-label={paused ? 'تشغيل الحركة' : 'إيقاف الحركة'} onClick={() => setPaused(!paused)}>
          {paused ? <Play size={15} /> : <Pause size={15} />}
        </button>}
      </div>
    </Reveal>
    <div className="feedback-crops" onPointerEnter={(e) => { if (e.pointerType === 'mouse') setHovered(true); }}
      onPointerLeave={() => setHovered(false)}
      onFocus={() => setFocused(true)}
      onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setFocused(false); }}
      onPointerDown={(e) => { if (e.pointerType !== 'mouse') setPaused(true); }}>
      {rows.map((messages, index) => <Reveal key={messages[0].src} delay={index * 0.08}>
        <FeedbackRow rowRef={index ? second : first} messages={messages} reverse={Boolean(index)} reduced={reduced}
          running={onScreen && !reduced && !paused && !hovered && !focused && !selected} onShow={setSelected} />
      </Reveal>)}
    </div>
    <dialog ref={dialog} className="feedback-dialog" aria-label="لقطة تجربة العميل" onCancel={(event) => { event.preventDefault(); setSelected(null); }}>
      <button ref={closeButton} type="button" className="icon-button" aria-label="إغلاق اللقطة" onClick={() => setSelected(null)}><X size={20} /></button>
      {selected && <img src={selected.src} alt={selected.alt} />}
    </dialog>
  </section>;
}
