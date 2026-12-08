import { createPortal } from "react-dom";

type Med = {
  drug: string;
  strength: string;
  form: string;
  dose: string;
  frequency: string;
  duration: string;
  quantity: string;
  instructions: string;
};

type Soap = {
  subjective: string;
  objective: string;
  assessment: string;
  plan: string;
};

type Props = {
  date: string;
  name: string;
  age: string | number;
  sex: string;
  address: string;
  soap: Soap;
  medications: Med[];
  prescriber: string;
};

function Line({
  label,
  children,
  className = "",
}: {
  label?: string;
  children?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={`rxp-line ${className}`}>
      {label && <span className="rxp-label">{label}</span>}
      <span className="rxp-fill">{children}</span>
    </div>
  );
}

export function RxPrintSheet({
  date,
  name,
  age,
  sex,
  address,
  soap,
  medications,
  prescriber,
}: Props) {
  const filled = medications.filter((m) => m.drug.trim());

  return createPortal(
    <div className="rx-print-root">
      <div className="rxp-page">
        <h1 className="rxp-title">PRESCRIPTION</h1>

        <Line label="Date">{date}</Line>

        <div className="rxp-row">
          <Line label="Name" className="rxp-grow">
            {name}
          </Line>
          <Line label="Age" className="rxp-age">
            {age}
          </Line>
          <Line label="Sex" className="rxp-sex">
            {sex}
          </Line>
        </div>

        <Line label="Address">{address}</Line>

        {/* SOAP */}
        <div className="rxp-soap">
          <Line label="Subjective" className="rxp-soap-line">
            {soap.subjective}
          </Line>
          <Line label="Objective" className="rxp-soap-line">
            {soap.objective}
          </Line>
          <Line label="Assessment" className="rxp-soap-line">
            {soap.assessment}
          </Line>
          <Line label="Plan" className="rxp-soap-line">
            {soap.plan}
          </Line>
        </div>

        <div className="rxp-symbol">Rx</div>

        {/* Medications: plain ruled lines, no field labels */}
        {filled.length === 0 ? (
          <div className="rxp-med">
            <Line />
            <Line />
          </div>
        ) : (
          filled.map((m, i) => {
            const drugLine = [m.drug, m.strength, m.form]
              .filter(Boolean)
              .join(" ");
            const sigLine = [
              m.dose,
              m.frequency,
              m.duration && `for ${m.duration}`,
            ]
              .filter(Boolean)
              .join(", ");

            return (
              <div className="rxp-med" key={i}>
                <Line>
                  {i + 1}. {drugLine}
                  {m.quantity ? ` — #${m.quantity}` : ""}
                </Line>
                <Line>
                  {sigLine}
                  {m.instructions
                    ? `${sigLine ? " — " : ""}${m.instructions}`
                    : ""}
                </Line>
              </div>
            );
          })
        )}

        {/* Centered signature line with printed name */}
        <div className="rxp-sign">
          <div className="rxp-sign-name">{prescriber.toUpperCase()}</div>
          <div className="rxp-sign-caption">SIGNATURE OVER PRINTED NAME</div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
