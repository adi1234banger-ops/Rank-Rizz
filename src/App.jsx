import React, { useMemo, useState } from "react";

import { EXAMS } from "./data/exams.js";
import { JEE } from "./data/jee.js";
import { PLANS } from "./data/plans.js";
import { predictBitsat, predictComedk, predictJee, predictViteee } from "./utils/predictors.js";

function Card({ children, className = "" }) {
  return (
    <div className={`rounded-[28px] border-4 border-black p-5 shadow-[6px_6px_0px_rgba(0,0,0,0.9)] ${className}`}>
      {children}
    </div>
  );
}

function TextInput({ value, onChange, placeholder }) {
  return (
    <input
      value={value || ""}
      onChange={(event) => onChange(event.target.value)}
      placeholder={placeholder}
      className="w-full rounded-2xl border-4 border-black bg-[#fffdf1] px-4 py-4 font-black"
    />
  );
}

function SelectInput({ value, onChange, children }) {
  return (
    <select
      value={value}
      onChange={(event) => onChange(event.target.value)}
      className="w-full rounded-2xl border-4 border-black bg-[#fffdf1] px-4 py-4 font-black"
    >
      {children}
    </select>
  );
}

export default function ExamPredictorUI() {
  const [examId, setExamId] = useState("jee");
  const [hopium, setHopium] = useState(52);
  const [dark, setDark] = useState(false);
  const [values, setValues] = useState({
    jee: { Attempt: "January", Shift: "22 Jan 2026 Shift 2" },
    comedk: { Shift: "Shift 1" },
  });
  const [plan, setPlan] = useState("choice");
  const [buyer, setBuyer] = useState({ name: "", phone: "", email: "" });
  const [sent, setSent] = useState(false);
  const [requestStatus, setRequestStatus] = useState({ type: "idle", message: "" });

  const exam = EXAMS.find((item) => item.id === examId) || EXAMS[0];
  const current = values[examId] || {};
  const firstField = exam.fields[0];
  const marks = firstField && current[firstField] !== undefined && current[firstField] !== "" ? Number(current[firstField]) : NaN;
  const attempt = current.Attempt || "January";
  const shifts = JEE.filter((item) => item.attempt === attempt);
  const selectedShift = shifts.some((item) => item.id === current.Shift) ? current.Shift : shifts[0]?.id;
  const chosenPlan = PLANS.find((item) => item.id === plan) || PLANS[1];

  const prediction = useMemo(() => {
    if (examId === "jee") return predictJee(marks, selectedShift, hopium);
    if (examId === "bitsat") return predictBitsat(marks, hopium);
    if (examId === "comedk") return predictComedk(marks, current.Shift || "Shift 1", hopium);
    if (examId === "viteee") return predictViteee(marks, hopium);
    return null;
  }, [examId, marks, selectedShift, hopium, current.Shift]);

  const result = prediction
    ? [
        [examId === "jee" ? "Approx AIR" : examId === "bitsat" ? "Chance" : "Expected Rank", prediction.a],
        [examId === "jee" ? "Percentile" : examId === "bitsat" ? "Closest Option" : examId === "viteee" ? "Score Used" : "Marks Used", prediction.b],
        [examId === "bitsat" ? "Cutoff Gap" : "Zone", prediction.c],
      ]
    : [
        ["Rank", "---"],
        ["Percentile", "---"],
        ["College", "---"],
      ];

  const setField = (field, value) => {
    setSent(false);
    setRequestStatus({ type: "idle", message: "" });
    setValues((oldValues) => {
      const next = { ...(oldValues[examId] || {}), [field]: value };

      if (examId === "jee" && field === "Attempt") {
        next.Shift = JEE.find((item) => item.attempt === value)?.id;
      }

      return { ...oldValues, [examId]: next };
    });
  };

  const resetRequestStatus = () => {
    setSent(false);
    setRequestStatus({ type: "idle", message: "" });
  };

  const submitLead = async () => {
    const cleanedBuyer = {
      name: buyer.name.trim(),
      phone: buyer.phone.trim(),
      email: buyer.email.trim(),
    };

    if (!cleanedBuyer.name || !cleanedBuyer.phone) {
      alert("Name and WhatsApp number required.");
      return;
    }

    setSent(false);
    setRequestStatus({ type: "saving", message: "Saving paid request..." });

    try {
      const response = await fetch("/api/report-requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          buyer: cleanedBuyer,
          plan: chosenPlan,
          exam: { id: exam.id, name: exam.name },
          hopium,
          inputs: current,
          result: Object.fromEntries(result),
          prediction,
        }),
      });
      const data = await response.json();

      if (!response.ok || !data.ok) {
        throw new Error(data.message || "Could not save paid request.");
      }

      setBuyer(cleanedBuyer);
      setSent(true);
      setRequestStatus({ type: "saved", message: `Saved to ${data.file}` });
    } catch (error) {
      setRequestStatus({
        type: "error",
        message: error.message || "Could not save paid request. Check that the local API server is running.",
      });
    }
  };

  return (
    <main
      className={`min-h-screen px-4 py-5 sm:px-6 lg:px-10 ${
        dark ? "bg-[#181818] text-[#fff7dc]" : "bg-[#fff7dc] text-black"
      }`}
      style={{ fontFamily: '"Comic Sans MS", "Comic Sans", cursive' }}
    >
      <nav className="mx-auto flex max-w-6xl items-center justify-between rounded-[28px] border-4 border-black bg-white px-4 py-3 text-black shadow-[6px_6px_0px_rgba(0,0,0,0.9)]">
        <div className="flex items-center gap-3">
          <div className="grid h-12 w-12 place-items-center rounded-2xl border-4 border-black bg-pink-300 text-2xl">
            {"\u{1F9C3}"}
          </div>
          <div>
            <h1 className="text-xl font-black">RankRizz</h1>
            <p className="text-xs opacity-70">rank predictor but less boring</p>
          </div>
        </div>
        <button
          onClick={() => setDark(!dark)}
          className="rounded-2xl border-4 border-black bg-cyan-200 px-4 py-2 text-sm font-black text-black shadow-[4px_4px_0px_rgba(0,0,0,0.9)]"
        >
          {dark ? "sun mode \u2600\uFE0F" : "night mode \u{1F319}"}
        </button>
      </nav>

      <section className="mx-auto grid max-w-6xl gap-6 py-8 lg:grid-cols-[1fr_1fr]">
        <Card className="bg-white text-black">
          <p className="mb-4 w-fit rounded-full border-4 border-black bg-lime-200 px-4 py-2 text-sm font-black">
            4 live tools + NEET soon
          </p>
          <h2 className="text-4xl font-black leading-tight sm:text-6xl">Marks daalo, panic kam karo.</h2>
          <p className="mt-5 text-base leading-7 opacity-80">
            JEE Jan/April, BITSAT, COMEDK and VITEEE predictors are live. NEET is coming soon. Predictions are
            approximate, not official.
          </p>
          <div className="mt-7 grid grid-cols-3 gap-3">
            {[
              ["5", "exams"],
              ["4", "live"],
              ["\u20B949", "report"],
            ].map(([stat, label]) => (
              <div key={label} className="rounded-2xl border-4 border-black bg-[#fff2a8] p-4 text-center">
                <p className="text-3xl font-black">{stat}</p>
                <p className="text-xs font-black opacity-70">{label}</p>
              </div>
            ))}
          </div>
        </Card>

        <Card className="bg-white text-black">
          <h3 className="text-2xl font-black">Predictor shelf</h3>
          <div className="mt-4 grid grid-cols-2 gap-3">
            {EXAMS.map((item) => (
              <button
                key={item.id}
                onClick={() => setExamId(item.id)}
                className={`min-h-[120px] rounded-[22px] border-4 border-black p-4 text-left shadow-[4px_4px_0px_rgba(0,0,0,0.9)] ${
                  item.id === examId ? item.color : "bg-white"
                }`}
              >
                <div className="flex justify-between">
                  <span className="text-3xl">{item.emoji}</span>
                  <span
                    className={`rounded-full border-2 border-black px-2 py-1 text-[10px] font-black ${
                      item.id !== "neet" ? "bg-green-300" : "bg-rose-300"
                    }`}
                  >
                    {item.id !== "neet" ? "LIVE" : "SOON"}
                  </span>
                </div>
                <p className="mt-2 font-black">{item.name}</p>
                <p className="text-xs font-bold opacity-60">max {item.max}</p>
              </button>
            ))}
          </div>
        </Card>
      </section>

      <section className="mx-auto grid max-w-6xl gap-6 lg:grid-cols-[0.75fr_1.25fr]">
        <Card className="bg-white text-black">
          <h3 className="text-2xl font-black">Exam list</h3>
          <div className="mt-4 space-y-3">
            {EXAMS.map((item) => (
              <button
                key={item.id}
                onClick={() => setExamId(item.id)}
                className={`flex w-full items-center gap-3 rounded-2xl border-4 border-black p-3 text-left shadow-[3px_3px_0px_rgba(0,0,0,0.9)] ${
                  item.id === examId ? item.color : "bg-white"
                }`}
              >
                <span className="text-2xl">{item.emoji}</span>
                <span className="flex-1">
                  <b>{item.name}</b>
                  <span className="block truncate text-xs opacity-60">{item.line}</span>
                </span>
                <span aria-hidden="true">{"\u2192"}</span>
              </button>
            ))}
          </div>
        </Card>

        <Card className="bg-white text-black">
          <div className={`rounded-[24px] border-4 border-black ${exam.color} p-5`}>
            <p className="text-sm font-black opacity-60">active predictor</p>
            <h2 className="text-4xl font-black">
              {exam.emoji} {exam.name}
            </h2>
            <p className="font-bold opacity-70">{exam.line}</p>
          </div>

          {examId === "neet" ? (
            <div className="mt-5 rounded-[24px] border-4 border-black bg-rose-200 p-6">
              <h3 className="text-4xl font-black">{"Coming Soon \u{1F9EA}"}</h3>
              <p className="mt-2 font-bold opacity-75">NEET predictor is locked. No fake ranks.</p>
            </div>
          ) : (
            <>
              <div className="mt-5 grid gap-4 sm:grid-cols-2">
                {exam.fields.map((field, index) => (
                  <label key={field}>
                    <span className="mb-2 block text-sm font-black opacity-70">{field}</span>
                    {examId === "jee" && field === "Attempt" ? (
                      <SelectInput value={attempt} onChange={(value) => setField(field, value)}>
                        <option>January</option>
                        <option>April</option>
                      </SelectInput>
                    ) : examId === "jee" && field === "Shift" ? (
                      <SelectInput value={selectedShift} onChange={(value) => setField(field, value)}>
                        {shifts.map((item) => (
                          <option key={item.id} value={item.id}>
                            {item.id} {"\u2014"} {item.difficulty}
                          </option>
                        ))}
                      </SelectInput>
                    ) : examId === "comedk" && field === "Shift" ? (
                      <SelectInput value={current[field] || "Shift 1"} onChange={(value) => setField(field, value)}>
                        <option>Shift 1</option>
                        <option>Shift 2</option>
                      </SelectInput>
                    ) : (
                      <TextInput
                        value={current[field]}
                        onChange={(value) => setField(field, value)}
                        placeholder={index === 0 ? "type score/marks" : "type here"}
                      />
                    )}
                  </label>
                ))}
              </div>

              <div className="mt-5 rounded-[24px] border-4 border-black bg-pink-200 p-5">
                <div className="flex justify-between">
                  <div>
                    <p className="text-xl font-black">Hopium meter</p>
                    <p className="text-sm font-bold opacity-70">adjusts the estimate slightly</p>
                  </div>
                  <b className="rounded-2xl border-4 border-black bg-white px-3 py-1 text-2xl">{hopium}%</b>
                </div>
                <input
                  type="range"
                  min="0"
                  max="100"
                  value={hopium}
                  onChange={(event) => setHopium(Number(event.target.value))}
                  className="mt-5 w-full accent-black"
                />
              </div>

              <div className="mt-5 grid gap-3 sm:grid-cols-3">
                {result.map(([title, value]) => (
                  <div
                    key={title}
                    className="rounded-2xl border-4 border-black bg-white p-4 shadow-[3px_3px_0px_rgba(0,0,0,0.9)]"
                  >
                    <p className="text-sm font-black opacity-60">{title}</p>
                    <p className="mt-2 break-words text-2xl font-black">{value}</p>
                  </div>
                ))}
              </div>

              {prediction && (
                <div className="mt-5 rounded-2xl border-4 border-black bg-lime-200 p-4 font-bold">
                  <b>Note:</b> {prediction.note}
                </div>
              )}

              {prediction && (
                <Card className="mt-5 bg-[#fff2a8]">
                  <div className="flex flex-col gap-3 sm:flex-row sm:justify-between">
                    <div>
                      <p className="text-sm font-black opacity-60">premium unlock</p>
                      <h3 className="text-3xl font-black">{"Get full college report \u{1F512}"}</h3>
                      <p className="text-sm font-bold opacity-75">
                        Free result gives range. Paid report gives colleges, branches, risk level and next steps.
                      </p>
                    </div>
                    <div className="rounded-2xl border-4 border-black bg-white px-4 py-3 text-center">
                      <p className="text-xs font-black opacity-60">selected</p>
                      <p className="text-2xl font-black">
                        {"\u20B9"}
                        {chosenPlan.price}
                      </p>
                    </div>
                  </div>

                  <div className="mt-4 grid gap-3 md:grid-cols-3">
                    {PLANS.map((item) => (
                      <button
                        key={item.id}
                        onClick={() => {
                          setPlan(item.id);
                          resetRequestStatus();
                        }}
                        className={`rounded-2xl border-4 border-black p-4 text-left shadow-[3px_3px_0px_rgba(0,0,0,0.9)] ${
                          plan === item.id ? "bg-pink-200" : "bg-white"
                        }`}
                      >
                        <p className="font-black">{item.name}</p>
                        <p className="text-2xl font-black">
                          {"\u20B9"}
                          {item.price}
                        </p>
                        {item.items.map((feature) => (
                          <p key={feature} className="text-xs font-bold opacity-70">
                            {"\u2022"} {feature}
                          </p>
                        ))}
                      </button>
                    ))}
                  </div>

                  <div className="mt-4 grid gap-3 md:grid-cols-3">
                    <TextInput
                      placeholder="your name"
                      value={buyer.name}
                      onChange={(value) => {
                        setBuyer({ ...buyer, name: value });
                        resetRequestStatus();
                      }}
                    />
                    <TextInput
                      placeholder="WhatsApp number"
                      value={buyer.phone}
                      onChange={(value) => {
                        setBuyer({ ...buyer, phone: value });
                        resetRequestStatus();
                      }}
                    />
                    <TextInput
                      placeholder="email optional"
                      value={buyer.email}
                      onChange={(value) => {
                        setBuyer({ ...buyer, email: value });
                        resetRequestStatus();
                      }}
                    />
                  </div>

                  <button
                    onClick={submitLead}
                    disabled={requestStatus.type === "saving"}
                    className="mt-4 w-full rounded-[24px] border-4 border-black bg-black px-6 py-4 text-xl font-black text-white shadow-[5px_5px_0px_rgba(255,105,180,0.9)] disabled:cursor-wait disabled:opacity-70"
                  >
                    {requestStatus.type === "saving" ? "saving paid request..." : "create paid report request \u2192"}
                  </button>

                  {sent && (
                    <div className="mt-4 rounded-2xl border-4 border-black bg-green-300 p-4 font-black">
                      Request saved. {requestStatus.message}
                    </div>
                  )}

                  {requestStatus.type === "error" && (
                    <div className="mt-4 rounded-2xl border-4 border-black bg-rose-300 p-4 font-black">
                      {requestStatus.message}
                    </div>
                  )}
                </Card>
              )}
            </>
          )}
        </Card>
      </section>
    </main>
  );
}
