import type { Metadata } from "next";
import Image from "next/image";

export const metadata: Metadata = {
  title: "درباره",
};

export default function AboutPage() {
  return (
    <main className="mx-auto max-w-2xl px-4 py-8 sm:px-6 sm:py-12">
      <article className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-card)] px-6 py-8 shadow-[0_1px_2px_rgba(0,0,0,0.03)] sm:px-10 sm:py-11">
        <div className="mb-6 flex items-center gap-4 border-b border-[var(--border-hairline)] pb-5">
          <Image
            src="/images/echolalia-logo.png"
            alt="لوگوی اکولالیا پلاس"
            width={64}
            height={64}
            className="h-14 w-14 shrink-0 rounded-xl border border-[var(--border-hairline)] object-cover"
          />
          <div>
            <h1 className="text-xl font-semibold">اکولالیا</h1>
            <a
              href="https://echolalia.ir"
              target="_blank"
              rel="noopener noreferrer"
              className="mt-0.5 inline-block text-xs text-[var(--text-muted)] underline decoration-[var(--border-hairline)] underline-offset-4 transition hover:text-[var(--text-ink)]"
            >
              echolalia.ir
            </a>
          </div>
        </div>

        <div className="space-y-4 text-[15.5px] leading-[2] text-[var(--text-ink)]">
          <p>
            این پروژه در راستای دسترسی‌پذیرتر کردن اشعار جهان با ترجمه فارسی
            ساخته شد. اشعار مستقیماً از آرشیو وب‌سایت اکولالیا استخراج و در رابط
            کاربری مدرن و ساده‌تر استفاده شد. بعد از حذف بایوگرافی‌ها، داستان‌ها و
            مطالب متفرقه آرشیو، ۱۸۴۱ قطعه شعر باقی ماند و در وب‌سایت قرار گرفت.
          </p>

          <h2 className="border-t border-[var(--border-hairline)] pt-4 text-base font-semibold">
            توضیحات اکولالیا:
          </h2>
          <p>
            اکولالیا، نام یک اختلال گفتاری که معادل آن در فارسی پژواک‌گویی است.
            اینجا مجموعه‌ای از شاعران جهان را به تفکیک ملیت و زبانشان قرار
            داده‌ایم. امیدواریم از خواندن آن لذت برده و به دیگران نیز سایت را
            پیشنهاد دهید. اِکولالیا یک پروژه با هزینه‌ی شخصی و حمایت مخاطبان است
            تا گزیده‌هایی از اشعار ترجمه شعر جهان را منتشر کند.
          </p>

          <div className="space-y-1.5 border-t border-[var(--border-hairline)] pt-4 text-sm text-[var(--text-muted)]">
            <p>
              فونت فارسی استفاده‌شده در این صفحه، فونت{" "}
              <a
                href="https://rastikerdar.github.io/tanha-font/"
                target="_blank"
                rel="noopener noreferrer"
                className="text-[var(--text-ink)] underline decoration-[var(--border-hairline)] underline-offset-4 transition hover:opacity-80"
              >
                تنها (Tanha)
              </a>{" "}
              اثر مرحوم صابر راستی‌کردار است.
            </p>
            <p>
              تصویر نمایه اکولالیا اثری از{" "}
              <a
                href="https://www.instagram.com/aliagha_hosseinpour"
                target="_blank"
                rel="noopener noreferrer"
                className="text-[var(--text-ink)] underline decoration-[var(--border-hairline)] underline-offset-4 transition hover:opacity-80"
              >
                علی آقا حسین پور
              </a>
            </p>
          </div>
        </div>
      </article>
    </main>
  );
}
