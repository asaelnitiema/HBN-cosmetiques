"""
Générateur de PDF Autonome en Pur Python (Sans dépendances externes)
Produit le fichier Documentation_Technique_et_Maintenance.pdf
"""

import os

class SimplePDF:
    def __init__(self):
        self.pages = []
        self.current_stream = []
        self.page_width = 595.28  # A4 pt
        self.page_height = 841.89
        self.margin = 50
        self.cursor_y = self.page_height - self.margin
        self.font_name = "F1"
        self.font_bold = "F2"

    def new_page(self):
        if self.current_stream:
            self.pages.append("".join(self.current_stream))
            self.current_stream = []
        self.cursor_y = self.page_height - self.margin
        # Fond de page / en-tête
        self.draw_header_footer()

    def draw_header_footer(self):
        # Ligne d'en-tête subtile
        page_num = len(self.pages) + 1
        stream = f"""
q
0.6 0.6 0.6 RG
1 w
{self.margin} {self.page_height - 35} m {self.page_width - self.margin} {self.page_height - 35} l S
BT
/F1 8 Tf
{self.margin} {self.page_height - 30} Td
(HBN COSMETIQUE - GUIDE DE MAINTENANCE & ARCHITECTURE) Tj
{self.page_width - self.margin - 50} 0 Td
(Page {page_num}) Tj
ET
0.6 0.6 0.6 RG
{self.margin} 35 m {self.page_width - self.margin} 35 l S
BT
/F1 8 Tf
{self.margin} 25 Td
(Systeme de Gestion Commerciale 100% Local - Conforme UML) Tj
ET
Q
"""
        self.current_stream.append(stream)

    def escape_text(self, text):
        # Convertir les accents en équivalents ASCII sûrs pour la police standard Helvetica de PDF
        replacements = {
            'é': 'e', 'è': 'e', 'ê': 'e', 'ë': 'e',
            'à': 'a', 'â': 'a', 'ä': 'a',
            'î': 'i', 'ï': 'i',
            'ô': 'o', 'ö': 'o',
            'ù': 'u', 'û': 'u', 'ü': 'u',
            'ç': 'c',
            'É': 'E', 'È': 'E', 'Ê': 'E',
            'À': 'A', 'Â': 'A',
            'Ç': 'C',
            '’': "'", '«': '"', '»': '"', '—': '-', '–': '-'
        }
        for k, v in replacements.items():
            text = text.replace(k, v)
        return text.replace('\\', '\\\\').replace('(', '\\(').replace(')', '\\)')

    def check_space(self, needed):
        if self.cursor_y - needed < self.margin + 30:
            self.new_page()

    def add_title_banner(self, title, subtitle):
        self.check_space(100)
        box_h = 70
        y = self.cursor_y - box_h
        # Rectangle de fond violet foncé
        self.current_stream.append(f"""
q
0.12 0.11 0.29 rg
{self.margin} {y} {self.page_width - 2 * self.margin} {box_h} re f
Q
BT
/F2 18 Tf
1 1 1 rg
{self.margin + 20} {y + 42} Td
({self.escape_text(title)}) Tj
/F1 10 Tf
0.88 0.66 0.43 rg
0 -18 Td
({self.escape_text(subtitle)}) Tj
ET
""")
        self.cursor_y = y - 25

    def add_heading1(self, text):
        self.check_space(45)
        self.cursor_y -= 15
        escaped = self.escape_text(text)
        self.current_stream.append(f"""
BT
/F2 14 Tf
0.12 0.11 0.29 rg
{self.margin} {self.cursor_y} Td
({escaped}) Tj
ET
q
0.61 0.31 0.87 RG
2 w
{self.margin} {self.cursor_y - 4} m {self.page_width - self.margin} {self.cursor_y - 4} l S
Q
""")
        self.cursor_y -= 18

    def add_heading2(self, text):
        self.check_space(35)
        self.cursor_y -= 10
        escaped = self.escape_text(text)
        self.current_stream.append(f"""
BT
/F2 11 Tf
0.61 0.31 0.87 rg
{self.margin} {self.cursor_y} Td
({escaped}) Tj
ET
""")
        self.cursor_y -= 14

    def add_paragraph(self, text):
        self.check_space(20)
        escaped = self.escape_text(text)
        self.current_stream.append(f"""
BT
/F1 9.5 Tf
0.15 0.15 0.15 rg
{self.margin} {self.cursor_y} Td
({escaped}) Tj
ET
""")
        self.cursor_y -= 14

    def add_bullet(self, text):
        self.check_space(16)
        escaped = self.escape_text(text)
        self.current_stream.append(f"""
BT
/F2 9.5 Tf
0.77 0.54 0.25 rg
{self.margin + 10} {self.cursor_y} Td
(-) Tj
/F1 9.5 Tf
0.15 0.15 0.15 rg
15 0 Td
({escaped}) Tj
ET
""")
        self.cursor_y -= 14

    def add_box(self, lines, bg_r=0.96, bg_g=0.96, bg_b=0.98):
        box_h = (len(lines) * 14) + 16
        self.check_space(box_h + 10)
        y = self.cursor_y - box_h
        self.current_stream.append(f"""
q
{bg_r} {bg_g} {bg_b} rg
0.8 0.8 0.8 RG
1 w
{self.margin} {y} {self.page_width - 2 * self.margin} {box_h} re B
Q
""")
        text_y = y + box_h - 14
        for line in lines:
            escaped = self.escape_text(line)
            self.current_stream.append(f"""
BT
/F1 8.5 Tf
0.1 0.1 0.1 rg
{self.margin + 12} {text_y} Td
({escaped}) Tj
ET
""")
            text_y -= 14
        self.cursor_y = y - 12

    def build(self, output_path):
        if self.current_stream:
            self.pages.append("".join(self.current_stream))

        # Construction des objets PDF
        objects = []
        
        # 1. Catalog
        objects.append("<< /Type /Catalog /Pages 2 0 R >>")
        
        # 2. Pages
        page_refs = [f"{4 + i * 2} 0 R" for i in range(len(self.pages))]
        objects.append(f"<< /Type /Pages /Kids [{ ' '.join(page_refs) }] /Count {len(self.pages)} >>")
        
        # 3. Fonts
        objects.append("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>")
        objects.append("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>")

        # Pages et Streams
        for i, page_content in enumerate(self.pages):
            content_idx = 5 + i * 2
            page_obj = f"""<< 
/Type /Page 
/Parent 2 0 R 
/MediaBox [0 0 {self.page_width} {self.page_height}] 
/Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> 
/Contents {content_idx} 0 R 
>>"""
            objects.append(page_obj)

            stream_bytes = page_content.encode('latin1')
            stream_obj = f"""<< /Length {len(stream_bytes)} >>
stream
{page_content}
endstream"""
            objects.append(stream_obj)

        # Ecriture avec table XREF
        with open(output_path, 'wb') as f:
            f.write(b"%PDF-1.4\n")
            xref_offsets = [0]
            
            for i, obj in enumerate(objects):
                xref_offsets.append(f.tell())
                obj_str = f"{i + 1} 0 obj\n{obj}\nendobj\n"
                f.write(obj_str.encode('latin1'))

            xref_start = f.tell()
            f.write(f"xref\n0 {len(objects) + 1}\n".encode('latin1'))
            f.write(b"0000000000 65535 f \n")
            for offset in xref_offsets[1:]:
                f.write(f"{offset:010d} 00000 n \n".encode('latin1'))

            trailer = f"""trailer
<< /Size {len(objects) + 1} /Root 1 0 R >>
startxref
{xref_start}
%%EOF\n"""
            f.write(trailer.encode('latin1'))

        print(f"PDF genere avec succes: {output_path} ({len(self.pages)} pages)")


def generate_documentation_pdf():
    pdf = SimplePDF()
    pdf.new_page()

    pdf.add_title_banner(
        "HBN COSMETIQUE - GUIDE TECHNIQUE DE MAINTENANCE",
        "Systeme Commercial POS & Stocks (100% Local) - Contact: 65 91 70 35"
    )

    pdf.add_heading1("1. PRESENTATION DU SYSTEME")
    pdf.add_paragraph("Ce document est le referentiel technique officiel pour assurer la maintenance et l'evolution")
    pdf.add_paragraph("du logiciel de gestion commerciale et de stocks HBN Cosmétique.")
    pdf.add_paragraph("Le systeme remplace integralement l'ancienne base Microsoft Access (GestCom) tout en garantissant :")
    pdf.add_bullet("Une execution 100% locale, autonome et sans necessite de connexion Internet.")
    pdf.add_bullet("Un demarrage en 1 clic via le fichier 'LANCER_APPLICATION.bat'.")
    pdf.add_bullet("La fidelite absolue aux diagrammes UML (Classes, Cas d'utilisation et Sequence).")
    pdf.add_bullet("Une interface tactile et clavier ultra-rapide concue pour le commerce cosmetique.")

    pdf.add_heading1("2. CONFORMITE AVEC LES DIAGRAMMES UML")
    pdf.add_heading2("2.1 Diagramme de Classes (Modele de Donnees)")
    pdf.add_paragraph("Toutes les entites modelisees sont instanciees dans la base de donnees locale SQLite :")
    pdf.add_bullet("Utilisateur & Role : Comptes d'acces (ADMINISTRATEUR ou VENDEUR) avec mot de passe.")
    pdf.add_bullet("Produit : Catalogue d'articles avec code-barres, prix, quantite_stock, seuil_alerte, lot, DLUO.")
    pdf.add_bullet("Categorie & Fournisseur : Classification des soins et gestion des fabricants distributeurs.")
    pdf.add_bullet("Vente & LigneVente : En-tete de ticket et composition du panier d'achat.")
    pdf.add_bullet("Achat & LigneAchat : Commandes de reapprovisionnement avec entree automatique en stock.")
    pdf.add_bullet("Client & SessionCaisse : Suivi des creances a credit et clotures de caisse journalieres.")

    pdf.add_heading2("2.2 Diagramme de Sequence (Algorithme de Vente)")
    pdf.add_paragraph("Le controleur 'venteController.js' implemente scrupuleusement la sequence validee :")
    pdf.add_paragraph("1. Verification de disponibilite : [quantite demandee <= quantite_stock].")
    pdf.add_paragraph("2. Si rupture : notification instantanee du stock restant et blocage de la ligne.")
    pdf.add_paragraph("3. Transaction atomique ACID (BEGIN TRANSACTION) :")
    pdf.add_bullet("Insertion de l'en-tete dans la table 'ventes'.")
    pdf.add_bullet("Insertion de chaque article dans 'lignes_vente'.")
    pdf.add_bullet("Decrementation automatique : quantite_stock = quantite_stock - quantite.")
    pdf.add_bullet("Validation totale (COMMIT) pour assurer l'integrite absolue des stocks.")
    pdf.add_bullet("Impression propre du ticket de caisse thermique (format 80mm).")

    # Page 2
    pdf.new_page()
    pdf.add_heading1("3. STRUCTURE DE L'APPLICATION (MVC LOCAL)")
    pdf.add_paragraph("Le code source est divise clairement en modules independants pour faciliter la maintenance :")
    pdf.add_box([
        "gestions cosmetiques/",
        "  |-- backend/",
        "  |     |-- config/database.js      -> Moteur SQLite natif (node:sqlite)",
        "  |     |-- controllers/            -> Logique metier (Ventes, Achats, Produits, Caisses)",
        "  |     |-- routes/router.js        -> Aiguillage des requetes API REST",
        "  |     |-- data/cosmetiques.db     -> Fichier de base de donnees locale unique",
        "  |     `-- server.js               -> Serveur HTTP local (port 3000)",
        "  |-- frontend/",
        "  |     |-- css/style.css           -> Charte graphique HBN Cosmétique & styles caisse",
        "  |     |-- js/                     -> Modules JavaScript (auth, pos, arretCaisse, produits...)",
        "  |     `-- index.html              -> Application monopage (SPA)",
        "  |-- docs/                         -> Documentation, schemas SQL et generateur PDF",
        "  `-- LANCER_APPLICATION.bat        -> Fichier de lancement pour Windows"
    ])

    pdf.add_heading1("4. GUIDE PRATIQUE POUR LES TACHES DE MAINTENANCE")
    pdf.add_heading2("4.1 Procedure de Sauvegarde (Backup) en 1 Clic")
    pdf.add_paragraph("Toutes les donnees de la boutique (stocks, ventes, caisses, clients) se trouvent dans :")
    pdf.add_bullet("Chemin : backend/data/cosmetiques.db")
    pdf.add_paragraph("Pour sauvegarder : fermez le logiciel et copiez simplement ce fichier sur une cle USB.")
    pdf.add_paragraph("Pour restaurer : collez le fichier au meme endroit sur n'importe quel autre PC.")

    pdf.add_heading2("4.2 Comment ajouter une nouvelle colonne dans la base ?")
    pdf.add_paragraph("Exemple : Ajouter le champ 'marque' a la table 'produits'.")
    pdf.add_paragraph("Etape 1 : Dans backend/config/database.js, ajoutez 'marque TEXT' dans le CREATE TABLE.")
    pdf.add_paragraph("Etape 2 : Dans backend/controllers/produitController.js, ajoutez 'marque' dans les requetes.")
    pdf.add_paragraph("Etape 3 : Dans frontend/js/produits.js, ajoutez le champ d'entree dans le formulaire modale.")

    pdf.add_heading2("4.3 Connexion d'un second ordinateur en reseau local")
    pdf.add_paragraph("Le serveur ecoute sur toutes les interfaces reseau de la machine :")
    pdf.add_paragraph("1. Sur le PC principal, la fenetre noire affiche l'adresse locale (ex: http://192.168.1.49:3000).")
    pdf.add_paragraph("2. Sur le deuxieme ordinateur (ou tablette) relie au meme Wi-Fi, ouvrez le navigateur.")
    pdf.add_paragraph("3. Saisissez http://192.168.1.49:3000 pour acceder a la caisse partagee.")

    pdf.add_heading2("4.4 Raccourcis Caisse (POS) pour la caissiere")
    pdf.add_bullet("F5 : Imprimer le dernier ticket de caisse.")
    pdf.add_bullet("F6 : Valider la vente et ajuster les stocks.")
    pdf.add_bullet("F8 : Se positionner sur 'Montant Remis' (calcul automatique du rendu de monnaie).")
    pdf.add_bullet("Echap : Vider le panier ou fermer la fenetre en cours.")

    output_file = os.path.join(os.path.dirname(__file__), "Documentation_Technique_et_Maintenance.pdf")
    pdf.build(output_file)

if __name__ == "__main__":
    generate_documentation_pdf()

