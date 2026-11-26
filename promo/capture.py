"""Captures haute résolution des écrans de l'application pour la vidéo promotionnelle.

Usage : python promo/capture.py <dossier_sortie> [url_base]
L'application doit tourner (ex. npx next start -p 3123).
"""
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright

OUT = Path(sys.argv[1])
BASE = sys.argv[2] if len(sys.argv) > 2 else "http://localhost:3123"
OUT.mkdir(parents=True, exist_ok=True)

# (nom, profil, chemin, thème, pleine page, action)
SHOTS = [
    ("landing", None, "/", "light", False, None),
    ("dash-dga", "u-dga", "/tableau-de-bord", "light", True, None),
    ("dash-dga-dark", "u-dga", "/tableau-de-bord", "dark", False, None),
    ("campagnes", "u-dga", "/campagnes", "light", False, None),
    ("campagne-kin02", "u-dga", "/campagnes/c-kin02", "light", True, None),
    ("zones-dga", "u-dga", "/zones", "light", False, None),
    ("agents", "u-dga", "/agents", "light", False, None),
    ("groupes", "u-dga", "/groupes", "light", True, None),
    ("agent-fiche", "u-dga", "/agents/AG-0029", "light", True, None),
    ("paie", "u-dga", "/paie", "light", True, None),
    ("baremes", "u-dga", "/baremes", "light", False, None),
    ("exports", "u-dga", "/exports", "light", False, None),
    ("journal", "u-dga", "/journal", "light", False, None),
    ("interop", "u-dga", "/interoperabilite", "light", False, None),
    ("dash-sup", "u-sup1", "/tableau-de-bord", "light", False, None),
    ("paie-dg", "u-dg", "/paie", "light", False, None),
    ("dash-agent", "u-ag1", "/tableau-de-bord", "light", True, None),
    ("zones-agent", "u-ag1", "/zones", "light", False, "map"),
    ("zones-agent-sat", "u-ag1", "/zones", "light", False, "satellite"),
    ("zones-agent-select", "u-ag1", "/zones", "light", False, "select"),
    ("paie-agent", "u-ag1", "/paie", "light", False, None),
]


def run():
    with sync_playwright() as p:
        browser = p.chromium.launch(channel="chrome", headless=True)
        only = set(sys.argv[3:])
        for name, persona, path, theme, full, action in SHOTS:
            if only and name not in only:
                continue
            ctx = browser.new_context(viewport={"width": 1600, "height": 900}, device_scale_factor=2, locale="fr-FR", color_scheme=theme)
            page = ctx.new_page()
            # Thème + données de démo fraîches
            page.goto(BASE + "/", wait_until="domcontentloaded")
            page.evaluate("(t) => { localStorage.clear(); localStorage.setItem('theme', t) }", theme)
            url = BASE + path + (f"?as={persona}" if persona else "")
            page.goto(url, wait_until="networkidle")
            page.wait_for_timeout(2600)  # animations (compteurs, graphiques)
            if action:
                page.locator(".geo-zone-map").first.scroll_into_view_if_needed()
                page.wait_for_timeout(500)
                if action == "satellite":
                    page.locator(".leaflet-control-layers").first.hover()
                    page.get_by_text("Satellite", exact=True).click()
                    page.mouse.move(800, 450)
                if action == "select":
                    page.locator(".geo-zone-map path.zone-mine").nth(1).click(force=True)
                page.wait_for_load_state("networkidle")
                page.wait_for_timeout(2500)  # tuiles de carte
                page.locator(".geo-zone-map").first.evaluate("e => e.closest('[class*=rounded-xl]').scrollIntoView({block: 'center'})")
                page.wait_for_timeout(800)
            page.screenshot(path=str(OUT / f"{name}.png"), full_page=full)
            print("ok", name)
            ctx.close()
        browser.close()


if __name__ == "__main__":
    run()
