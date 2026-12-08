// Variant B of "Razlaga računa": no year/month dropdowns – the latest invoice is shown right away and
// any other billing period is one click away in a row of period chips.
import React, { useEffect, useMemo, useState } from "react";
import { HiChevronDown, HiChevronUp } from "react-icons/hi";
import { getManualInvoice, getAvailableMonths, getAvailableYears, ManualInvoice } from "src/index";
import { auth } from "src/firebase-config";
import { explanationTexts } from "./ReceiptExplanation";
import { trackEvent } from "src/utils/abTest";

const MONTHS = ["januar", "februar", "marec", "april", "maj", "junij", "julij", "avgust", "september", "oktober", "november", "december"];
const MONTHS_SHORT = ["jan", "feb", "mar", "apr", "maj", "jun", "jul", "avg", "sep", "okt", "nov", "dec"];

type Period = { year: string; month: string };

const monthIndex = (m: string) => parseInt(m, 10) - 1;

const InvoiceTableB: React.FC = () => {
  const [periods, setPeriods] = useState<Period[]>([]);
  const [selected, setSelected] = useState<Period | null>(null);
  const [invoice, setInvoice] = useState<ManualInvoice | null>(null);
  const [openRows, setOpenRows] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);

  const keyId = auth.config.apiKey;
  const userSessionid = "firebase:authUser:" + keyId + ":[DEFAULT]";

  const getUid = (): string => {
    const sessionUser = sessionStorage.getItem(userSessionid);
    if (sessionUser) {
      try {
        const user = JSON.parse(sessionUser);
        if ("uid" in user) return user.uid;
      } catch {}
    }
    return "";
  };

  // all billing periods, newest first; the newest one is preselected
  useEffect(() => {
    const uid = getUid();
    if (!uid) return;
    (async () => {
      try {
        const years = await getAvailableYears(uid);
        const perYear = await Promise.all(
          years.map(async (year) => (await getAvailableMonths(uid, year)).map((month) => ({ year, month })))
        );
        const all = perYear.flat().sort((a, b) => (b.year + b.month.padStart(2, "0")).localeCompare(a.year + a.month.padStart(2, "0")));
        setPeriods(all);
        setSelected(all[0] ?? null);
        if (!all.length) setLoading(false);
      } catch (err) {
        console.error(err);
        setLoading(false);
      }
    })();
  }, []);

  useEffect(() => {
    const uid = getUid();
    if (!uid || !selected) return;
    setLoading(true);
    getManualInvoice(uid, selected.year, selected.month)
      .then((inv) => {
        setInvoice(inv);
        if (inv) {
          trackEvent("racun_prikazan");
          if (selected.year === "2025" && monthIndex(selected.month) === 7) trackEvent("naloga1_racun_avgust_2025");
        }
      })
      .catch((err) => {
        console.error(err);
        setInvoice(null);
      })
      .finally(() => setLoading(false));
  }, [selected]);

  const byYear = useMemo(() => {
    const groups: Record<string, Period[]> = {};
    periods.forEach((p) => (groups[p.year] ||= []).push(p));
    return Object.entries(groups).sort(([a], [b]) => b.localeCompare(a));
  }, [periods]);

  const fmt = (value: string | number | undefined, label: string) => {
    if (label === "Opomba") return value || "–";
    return value !== undefined && value !== "" ? `${value} €` : "–";
  };

  const toggle = (label: string) =>
    setOpenRows((prev) => {
      const next = new Set(prev);
      next.has(label) ? next.delete(label) : next.add(label);
      return next;
    });

  const isSelected = (p: Period) => selected?.year === p.year && selected?.month === p.month;

  return (
    <div className="bg-white dark:bg-darkgray p-6 relative w-full break-words">
      <h5 className="text-3xl font-bold mb-4 text-center">Račun na kratko</h5>
      <p className="text-gray-600 text-lg max-w-2xl mx-auto text-center">
        Hiter in jasen pregled tvojega računa. Prikazan je zadnji račun, drug mesec izbereš spodaj.
      </p>
      <br />

      {periods.length > 0 && (
        <fieldset className="mb-6">
          <legend className="text-sm font-medium text-gray-700 mb-2">Obračunsko obdobje</legend>
          <div className="space-y-2">
            {byYear.map(([year, list]) => (
              <div key={year} className="flex items-center gap-2 flex-wrap">
                <span className="w-12 text-sm font-semibold text-gray-700">{year}</span>
                {list.map((p) => (
                  <button
                    key={p.year + p.month}
                    type="button"
                    aria-pressed={isSelected(p)}
                    aria-label={`${MONTHS[monthIndex(p.month)]} ${p.year}`}
                    onClick={() => setSelected(p)}
                    className={`px-4 py-2 rounded-full text-sm font-medium border transition ${
                      isSelected(p)
                        ? "bg-primary text-white border-primary"
                        : "bg-white text-gray-700 border-gray-400 hover:border-primary hover:text-primary"
                    }`}
                  >
                    {MONTHS_SHORT[monthIndex(p.month)] ?? p.month}
                  </button>
                ))}
              </div>
            ))}
          </div>
        </fieldset>
      )}

      {loading && <p>Nalaganje ...</p>}

      {!loading && !periods.length && <p className="text-center text-gray-700">Ni naloženih računov.</p>}

      {!loading && selected && !invoice && <p>Ni podatkov za izbran mesec.</p>}

      {!loading && invoice && selected && (
        <>
          <h6 className="text-lg font-semibold text-gray-800 mb-3">
            Račun za {MONTHS[monthIndex(selected.month)]} {selected.year}
          </h6>
          <div className="overflow-x-auto rounded-xl">
            <table className="w-full text-sm">
              <thead className="bg-blue-200 text-blue-800 uppercase text-xs font-semibold">
                <tr>
                  <th className="px-6 py-5 text-left">Postavka</th>
                  <th className="px-6 py-5 text-left">Znesek</th>
                  <th className="px-6 py-5 text-right">Podrobnosti</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {[
                  { label: "Skupni znesek brez DDV", value: invoice.totalAmount },
                  { label: "Strošek energije", value: invoice.energyCost },
                  { label: "Omrežnina", value: invoice.networkCost },
                  { label: "Prispevki in ostalo", value: invoice.surcharges },
                  { label: "Penali", value: invoice.penalties },
                  { label: "DDV", value: invoice.vat },
                  { label: "Opomba", value: invoice.note || "–" },
                ].map((row) => (
                  <React.Fragment key={row.label}>
                    <tr className="hover:bg-gray-50 transition-colors">
                      <td className="px-6 py-5 font-medium text-gray-800">{row.label}</td>
                      <td className="px-6 py-5 font-mono text-gray-700">{fmt(row.value, row.label)}</td>
                      <td className="px-6 py-5 text-right">
                        <button
                          type="button"
                          onClick={() => toggle(row.label)}
                          className="text-gray-500 hover:text-gray-700 transition"
                          aria-expanded={openRows.has(row.label)}
                          aria-label={`Podrobnosti: ${row.label}`}
                        >
                          {openRows.has(row.label) ? <HiChevronUp className="w-5 h-5" /> : <HiChevronDown className="w-5 h-5" />}
                        </button>
                      </td>
                    </tr>
                    {openRows.has(row.label) && (
                      <tr>
                        <td colSpan={3} className="px-6 py-4 text-sm text-blue-800 bg-blue-50">
                          <span className="font-semibold">{row.label}</span>: {explanationTexts[row.label]}
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
};

export default InvoiceTableB;
