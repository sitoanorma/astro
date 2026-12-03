# Contribuire

Issue e pull request sono benvenute, in italiano o in inglese.

## Regole

1. **Nessuna richiesta esterna non richiesta**: niente CDN, font remoti, telemetria o controlli di licenza.
2. **Zero dipendenze di runtime** dove possibile.
3. **Lo standard `data-legal`**: si usano solo gli attributi della specifica. Se serve altro, apri prima una issue.
4. **Accessibilità**: ogni interfaccia passa axe-core e si usa da tastiera.

## Come lavorare

```sh
npm install
npm run typecheck && npm run build && npm run test:unit
```

Il codice è TypeScript senza sintassi da trasformare (`erasableSyntaxOnly`): i test unitari girano direttamente con
Node.

## Rilasci

1. Aggiorna `version` in `package.json` (e il `CHANGELOG.md`, se c'è).
2. Crea e pubblica il tag `v<versione>` (es. `git tag v1.2.3 && git push origin v1.2.3`).
3. Il workflow `publish.yml` controlla che il tag corrisponda alla versione, esegue i test e pubblica con npm Trusted
   Publishing e provenance. Nel repository non ci sono token.
