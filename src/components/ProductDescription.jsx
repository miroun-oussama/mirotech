/** Description détaillée d'un produit : un bloc par langue (titre, texte, points forts, compatibilité). */
export default function ProductDescription({ blocks }) {
  return (
    <div className="product-description">
      {blocks.map((b) => (
        <section key={b.lang} lang={b.lang} dir={b.lang === "ar" ? "rtl" : "ltr"}>
          <h2>{b.title}</h2>
          <p>{b.text}</p>
          {b.pointsTitle && <h3 dir="auto">{b.pointsTitle}</h3>}
          <ul>
            {b.points.map(([icon, label, heading]) => (
              <li key={label}>
                {icon && <span aria-hidden="true">{icon}</span>}
                <bdi>{heading && <><strong>{heading}</strong>{" "}</>}{label}</bdi>
              </li>
            ))}
          </ul>
          {b.noteTitle && <h3 dir="auto">{b.noteTitle}</h3>}
          <p className="product-description-note">{b.note}</p>
          {b.noteFollowUp && <p>{b.noteFollowUp}</p>}
          {b.delivery && (
            <>
              <h3 dir="auto">{b.deliveryTitle}</h3>
              <ul>{b.delivery.map((text) => <li key={text} dir="auto">{text}</li>)}</ul>
            </>
          )}
          {b.closing && <h3>{b.closing}</h3>}
        </section>
      ))}
    </div>
  );
}
