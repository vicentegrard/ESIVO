/* PROFILS PUBLICS ESIVO */
// Compatibilité avec les versions de Firestore sans Query.count().
async function compterDocumentsProfil(query) {
  if (typeof query.count === "function") {
    const resultat = await query.count().get();
    return Number(resultat.data()?.count) || 0;
  }
  const snapshot = await query.get();
  return snapshot.size;
}

function echapperHTMLProfil(valeur) {
  return String(valeur ?? "").replace(/[&<>"']/g, c => ({
    "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"
  })[c]);
}

function fermerProfilMembre() {
  const modal = document.getElementById("esivoProfilModal");
  if (!modal) return;
  modal.remove();
  document.body.style.overflow = "";
  if (window.esivoProfilFocusPrecedent && document.contains(window.esivoProfilFocusPrecedent)) {
    window.esivoProfilFocusPrecedent.focus();
  }
  window.esivoProfilFocusPrecedent = null;
}

async function ouvrirProfilMembre(uid) {
  if (!uid || !window.esivoDb) return;
  fermerProfilMembre();
  window.esivoProfilFocusPrecedent = document.activeElement;
  document.body.style.overflow = "hidden";

  const modal = document.createElement("div");
  modal.id = "esivoProfilModal";
  modal.className = "esivo-profil-overlay";
  modal.setAttribute("role", "presentation");
  modal.innerHTML =
    '<section class="esivo-profil-dialog" role="dialog" aria-modal="true" aria-label="Profil public ESIVO" tabindex="-1">' +
      '<button type="button" class="esivo-profil-close" data-fermer-profil aria-label="Fermer le profil">×</button>' +
      '<div class="esivo-profil-loading" role="status">Chargement du profil…</div>' +
    '</section>';
  document.body.appendChild(modal);
  modal.querySelector("[data-fermer-profil]").focus();

  try {
    const commentairesQuery = window.esivoDb.collection("commentaires").where("uid", "==", uid);
    // Les détails de points restent privés : seul le membre peut lire son document.
    const estProfilPropre = window.esivoAuth?.currentUser?.uid === uid;
    const [profilDoc, nombreCommentaires, commentairesRecentsResult, pointsDoc, classementDoc] = await Promise.all([
      window.esivoDb.collection("profils_publics").doc(uid).get(),
      compterDocumentsProfil(commentairesQuery),
      commentairesQuery.orderBy("createdAt", "desc").limit(3).get().catch(async erreur => {
        console.warn("Index commentaires (uid, createdAt) indisponible :", erreur);
        return commentairesQuery.get();
      }),
      estProfilPropre
        ? window.esivoDb.collection("pronostics_points").doc(uid).get()
        : Promise.resolve(null),
      window.esivoDb.collection("pronostics_classement").doc(uid).get()
    ]);

    if (document.getElementById("esivoProfilModal") !== modal) return;
    if (!profilDoc.exists) {
      modal.querySelector(".esivo-profil-dialog").innerHTML =
        '<button type="button" class="esivo-profil-close" data-fermer-profil aria-label="Fermer le profil">×</button>' +
        '<div class="esivo-profil-loading">Ce profil public n’est plus disponible.</div>';
      return;
    }

    const profil = { ...profilDoc.data(), uid };
    const badge = badgeMembreAnnuaire(profil);
    const pseudo = profil.pseudo || "Membre ESIVO";
    const nom = profil.afficherNomPrenom === true
      ? [profil.prenom, profil.nom].filter(Boolean).join(" ")
      : "";
    const photo = profil.photoDataUrl ||
      "https://ui-avatars.com/api/?name=ESIVO&background=292930&color=fff&size=128";
    const dateInscription = profil.dateInscription?.toDate
      ? profil.dateInscription.toDate()
      : (profil.dateInscription ? new Date(profil.dateInscription) : null);
    const dateTexte = dateInscription && !Number.isNaN(dateInscription.getTime())
      ? dateInscription.toLocaleDateString("fr-FR", { day:"numeric", month:"long", year:"numeric" })
      : "Date indisponible";

    // Les statistiques de pronostics sont déjà consolidées par membre.
    // On évite ainsi de relire toutes les rencontres et chaque sous-document participant.
    // Les statistiques publiques sont des agrégats non sensibles stockés
    // dans le document de classement, lisible par tous.
    const detailsPronostics = estProfilPropre && pointsDoc?.exists && pointsDoc.data().details
      && typeof pointsDoc.data().details === "object"
      ? pointsDoc.data().details
      : {};
    const valeursPronostics = Object.values(detailsPronostics)
      .map(valeur => Number(valeur))
      .filter(Number.isFinite);
    const statistiquesPubliques = classementDoc?.exists ? classementDoc.data() : {};
    const pronosticsJoues = Number.isFinite(Number(statistiquesPubliques.pronosticsJoues))
      ? Number(statistiquesPubliques.pronosticsJoues)
      : (estProfilPropre ? valeursPronostics.length : null);
    const pronosticsRecompenses = Number.isFinite(Number(statistiquesPubliques.pronosticsRecompenses))
      ? Number(statistiquesPubliques.pronosticsRecompenses)
      : (estProfilPropre ? valeursPronostics.filter(points => points > 0).length : null);
    const tauxRecompense = pronosticsJoues > 0 && pronosticsRecompenses !== null
      ? Math.round((pronosticsRecompenses / pronosticsJoues) * 100)
      : (pronosticsJoues === 0 ? 0 : null);

    // Le total est déjà publié dans le document de classement public.
    const totalPoints = classementDoc.exists
      ? Number(classementDoc.data().total || 0)
      : (pointsDoc?.exists ? Number(pointsDoc.data().total || 0) : 0);
    let rangMembre = 0;
    if (classementDoc.exists) {
      const totalMembre = Number(classementDoc.data().total) || 0;
      const membresDevant = await compterDocumentsProfil(
        window.esivoDb.collection("pronostics_classement").where("total", ">", totalMembre)
      );
      rangMembre = membresDevant + 1;
    }
    const distinctions = [];
    if (rangMembre >= 1 && rangMembre <= 3) {
      distinctions.push({icone:rangMembre===1?"🥇":rangMembre===2?"🥈":"🥉",titre:"Podium ESIVO",detail:"Dans les trois premiers du classement général"});
    }
    if (estProfilPropre && pronosticsJoues >= 10) {
      distinctions.push({icone:"🎯",titre:"Pronostiqueur régulier",detail:pronosticsJoues+" rencontres comptabilisées"});
    }
    if (estProfilPropre && pronosticsJoues >= 5 && tauxRecompense >= 60) {
      distinctions.push({icone:"⭐",titre:"Récompenses fréquentes",detail:tauxRecompense+" % des rencontres ont rapporté des points"});
    }
    const distinctionsHTML = distinctions.length
      ? '<section class="esivo-profil-awards"><h3>DISTINCTIONS PRONOSTICS</h3><div class="esivo-profil-awards-list">' +
        distinctions.map(item => '<div class="esivo-profil-award"><span aria-hidden="true">' + item.icone + '</span><div><strong>' + echapperHTMLProfil(item.titre) + '</strong><small>' + echapperHTMLProfil(item.detail) + '</small></div></div>').join("") +
        '</div></section>'
      : '<section class="esivo-profil-awards"><h3>DISTINCTIONS PRONOSTICS</h3><p class="esivo-profil-empty">Les distinctions se débloqueront au fil de tes performances.</p></section>';

    const commentairesRecents = commentairesRecentsResult.docs
      .map(doc => ({ id: doc.id, ...doc.data() }))
      .sort((a,b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0))
      .slice(0,3);

    const activiteHTML = commentairesRecents.length
      ? commentairesRecents.map(commentaire => {
          const texte = echapperHTMLProfil(commentaire.texte || "").replace(/\n/g,"<br>");
          return '<div class="esivo-profil-comment">' + (texte || "Commentaire") + '</div>';
        }).join("")
      : '<p class="esivo-profil-empty">Aucun commentaire publié pour le moment.</p>';

    const nomHTML = nom
      ? '<span class="esivo-profil-nom">' + echapperHTMLProfil(nom) + '</span>'
      : "";
    const descriptionHTML = profil.description
      ? '<p class="esivo-profil-description">' + echapperHTMLProfil(profil.description) + '</p>'
      : "";

    modal.querySelector(".esivo-profil-dialog").innerHTML =
      '<button type="button" class="esivo-profil-close" data-fermer-profil aria-label="Fermer le profil">×</button>' +
      '<header class="esivo-profil-header">' +
        '<img class="esivo-profil-avatar" src="' + echapperHTMLProfil(photo) + '" alt="Photo de ' + echapperHTMLProfil(pseudo) + '">' +
        '<div class="esivo-profil-heading"><span class="esivo-profil-kicker">ESIVO · PROFIL MEMBRE</span>' +
          '<h2 id="esivoProfilTitre">' + echapperHTMLProfil(pseudo) + '</h2>' + nomHTML +
          '<span class="esivo-profil-badge" style="background:' + echapperHTMLProfil(badge.fond) + ';color:' + echapperHTMLProfil(badge.couleur) + '">' +
            echapperHTMLProfil(badge.texte) + '</span></div></header>' +
      '<div class="esivo-profil-body">' + descriptionHTML +
        '<p class="esivo-profil-meta">Membre depuis le ' + echapperHTMLProfil(dateTexte) + '</p>' +
        '<div class="esivo-profil-stats">' +
          '<div class="esivo-profil-stat"><span>Commentaires</span><strong>' + nombreCommentaires + '</strong><small>publications</small></div>' +
          '<div class="esivo-profil-stat"><span>Pronostics joués</span><strong>' + (pronosticsJoues === null ? "—" : pronosticsJoues) + '</strong><small>rencontres terminées' + '</small></div>' +
          '<div class="esivo-profil-stat"><span>Pronostics récompensés</span><strong>' + (pronosticsRecompenses === null ? "—" : pronosticsRecompenses) + '</strong><small>rencontres ayant rapporté des points' + '</small></div>' +
          '<div class="esivo-profil-stat"><span>Taux de récompense</span><strong>' + (tauxRecompense === null ? "—" : tauxRecompense + "%") + '</strong><small>des pronostics comptabilisés' + '</small></div>' +
          '<div class="esivo-profil-stat"><span>Points</span><strong>' + totalPoints + '</strong><small>classement ESIVO</small></div>' +
          '<div class="esivo-profil-stat"><span>Classement</span><strong>' + (rangMembre > 0 ? "#" + rangMembre : "—") + '</strong><small>rang général</small></div>' +
        '</div>' +
        distinctionsHTML +
        '<section class="esivo-profil-activity"><h3>DERNIERS COMMENTAIRES</h3>' + activiteHTML + '</section>' +
      '</div>';
    modal.querySelector("[data-fermer-profil]").focus();
  } catch (erreur) {
    console.error("Erreur de chargement du profil ESIVO :", erreur);
    const dialogue = modal.querySelector(".esivo-profil-dialog");
    if (dialogue) {
      dialogue.innerHTML =
        '<button type="button" class="esivo-profil-close" data-fermer-profil aria-label="Fermer le profil">×</button>' +
        '<div class="esivo-profil-loading">Impossible de charger ce profil pour le moment.</div>';
    }
  }
}

function initialiserInteractionsProfils() {
  if (window.esivoProfilsInteractionsInitialisees) return;
  window.esivoProfilsInteractionsInitialisees = true;

  document.addEventListener("click", event => {
    const fermer = event.target.closest("[data-fermer-profil]");
    if (fermer) {
      fermerProfilMembre();
      return;
    }
    const modal = document.getElementById("esivoProfilModal");
    if (modal && event.target === modal) {
      fermerProfilMembre();
      return;
    }
    const declencheur = event.target.closest("[data-profil-uid]");
    if (declencheur) {
      event.preventDefault();
      ouvrirProfilMembre(declencheur.dataset.profilUid);
    }
  });

  document.addEventListener("keydown", event => {
    const modal = document.getElementById("esivoProfilModal");
    const dialogue = modal?.querySelector(".esivo-profil-dialog");

    if (event.key === "Escape" && modal) {
      fermerProfilMembre();
      return;
    }

    if (event.key === "Tab" && modal && dialogue) {
      const elements = [...dialogue.querySelectorAll(
        'button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
      )].filter(element => element.getClientRects().length > 0);

      if (!elements.length) {
        event.preventDefault();
        dialogue.focus();
        return;
      }

      const premier = elements[0];
      const dernier = elements[elements.length - 1];

      if (!dialogue.contains(document.activeElement)) {
        event.preventDefault();
        (event.shiftKey ? dernier : premier).focus();
      } else if (event.shiftKey && document.activeElement === premier) {
        event.preventDefault();
        dernier.focus();
      } else if (!event.shiftKey && document.activeElement === dernier) {
        event.preventDefault();
        premier.focus();
      }
      return;
    }

    if ((event.key === "Enter" || event.key === " ") &&
        event.target.matches("[data-profil-uid]") &&
        event.target.tagName !== "BUTTON") {
      event.preventDefault();
      ouvrirProfilMembre(event.target.dataset.profilUid);
    }
  });
}
initialiserInteractionsProfils();

