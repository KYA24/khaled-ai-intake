import React, { useEffect, useRef, useState } from 'react';
import { Heading } from '@chakra-ui/react';
import { Maximize2, X } from 'lucide-react';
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
  const drag = useRef({ active: false, moved: false, startX: 0, startScroll: 0, pointerId: null });
  const [dragging, setDragging] = useState(false);

  useEffect(() => {
    if (!running || !rowRef.current || !copies.current) return;
    const view = rowRef.current;
    const duplicate = copies.current;
    let period = duplicate.offsetLeft;
    let position = period > 0 ? view.scrollLeft % period : view.scrollLeft;
    let lastTime;
    let frame;

    const observer = new ResizeObserver(() => { period = duplicate.offsetLeft; });
    observer.observe(view);
    function advance(time) {
      if (lastTime !== undefined && period > 0 && !drag.current.active) {
        const step = Math.min(time - lastTime, 48) * (reverse ? -0.027 : 0.025);
        position = (position + step + period) % period;
        view.scrollLeft = position;
      } else if (drag.current.active && period > 0) {
        position = ((view.scrollLeft % period) + period) % period;
      }
      lastTime = time;
      frame = requestAnimationFrame(advance);
    }
    frame = requestAnimationFrame(advance);
    return () => { cancelAnimationFrame(frame); observer.disconnect(); };
  }, [reverse, rowRef, running]);

  function onPointerDown(event) {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    const view = rowRef.current;
    if (!view) return;
    drag.current = { active: true, moved: false, startX: event.clientX, startScroll: view.scrollLeft, pointerId: event.pointerId };
  }

  function onPointerMove(event) {
    if (!drag.current.active || event.pointerId !== drag.current.pointerId) return;
    const view = rowRef.current;
    if (!view) return;
    const dx = event.clientX - drag.current.startX;
    if (!drag.current.moved && Math.abs(dx) > 5) {
      drag.current.moved = true;
      setDragging(true);
      try { view.setPointerCapture(event.pointerId); } catch {}
    }
    if (!drag.current.moved) return;
    const period = copies.current?.offsetLeft || 0;
    const next = drag.current.startScroll - dx;
    view.scrollLeft = period > 0 ? ((next % period) + period) % period : next;
  }

  function endDrag(event) {
    if (!drag.current.active || event.pointerId !== drag.current.pointerId) return;
    const view = rowRef.current;
    drag.current.active = false;
    setDragging(false);
    try { if (view?.hasPointerCapture(event.pointerId)) view.releasePointerCapture(event.pointerId); } catch {}
    setTimeout(() => { drag.current.moved = false; }, 0);
  }

  return <div ref={rowRef} dir="ltr" className={`feedback-row${dragging ? ' is-dragging' : ''}`}
    aria-label={reverse ? 'الصف الثاني' : 'الصف الأول'} tabIndex={0}
    onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={endDrag} onPointerCancel={endDrag}>
    {[false, ...(!reduced ? [true] : [])].map((duplicate) => <div key={String(duplicate)}
      ref={duplicate ? copies : undefined} className="feedback-group" aria-hidden={duplicate || undefined}>
      {messages.map((message) => <button key={message.src} className="feedback-card" type="button"
        tabIndex={duplicate ? -1 : undefined}
        onClick={(event) => { if (drag.current.moved) { event.preventDefault(); return; } onShow(message); }}
        aria-label={`${message.alt} افتح الرسالة كاملة`}>
        <Magnetic strength={5} className="feedback-photo">
          <img src={message.src} alt="" loading="lazy" draggable="false" />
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
  const [selected, setSelected] = useState(null);

  useEffect(() => {
    if (selected) {
      if (!dialog.current.open) dialog.current.showModal();
      closeButton.current.focus();
    } else if (dialog.current.open) {
      dialog.current.close();
    }
  }, [selected]);

  return <section className={"feedback wrap section-space" + (compact ? " feedback-compact" : "")} id="testimonials" aria-labelledby="feedback-title" ref={sectionRef}>
    <Reveal className="feedback-head">
      <div>
        <Heading as="h2" id="feedback-title">تجارب <em>العملاء</em></Heading>
      </div>
    </Reveal>
    <div className="feedback-crops">
      {rows.map((messages, index) => <Reveal key={messages[0].src} delay={index * 0.08}>
        <FeedbackRow rowRef={index ? second : first} messages={messages} reverse={Boolean(index)} reduced={reduced}
          running={onScreen && !reduced && !selected} onShow={setSelected} />
      </Reveal>)}
    </div>
    <dialog ref={dialog} className="feedback-dialog" aria-label="لقطة تجربة العميل" onCancel={(event) => { event.preventDefault(); setSelected(null); }}>
      <button ref={closeButton} type="button" className="icon-button" aria-label="إغلاق اللقطة" onClick={() => setSelected(null)}><X size={20} /></button>
      {selected && <img src={selected.src} alt={selected.alt} />}
    </dialog>
  </section>;
}
