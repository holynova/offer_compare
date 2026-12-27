# OfferLens · Job offer comparison

[Open OfferLens](https://offer-compare.xiaosang.cc/) · [GitHub](https://github.com/holynova/offer_compare) · [中文](./README.md)

Compare up to six job offers in mainland China. See how much cash you could keep after taxes and living costs, what your time is worth including the commute, and how stock and options could change your earnings over five years. The interface is in Chinese.

![Three fictional offers compared by compensation, take-home pay, hourly pay and overall score](./screenshot.png)

## Compare your offers

1. Select **添加 Offer** to start a personal list. Three fictional examples live in a separate list.
2. Enter a gross monthly salary. Pasting `30k × 12 + 3` sets a monthly salary of ¥30,000, twelve guaranteed payments and a variable bonus of three months’ pay. Count a guaranteed thirteenth month as fixed pay. Blank names are numbered automatically.
3. Under **五险一金与个税**, enter actual contribution bases, rates and deductions. The city is a label. Review the defaults before using the estimates.
4. Under **股票与期权**, enter the total grant value or shares and reference price. For options, enter the strike price, including zero if applicable, and likelihood of payout. Both awards share the exchange rate and vesting schedule. Enter the rate for foreign currencies. For custom schedules, year five gets the remaining percentage. Open the equity breakdown to see how much an offer would be worth if the shares paid nothing.
5. Under **工作与生活**, enter hours, travel time, annual leave and expenses. Rate growth, team and stability.
6. Save and add another offer. Select a figure to inspect its calculation. Try different years, scenarios and priorities. The five-year CSV includes annual amounts and cumulative totals.

## Move saved offers

1. In your original browser, open the [old site](https://holynova.github.io/offer_compare/). Choose **我的方案** or **示例数据**, then **备份与迁移**, and download a JSON backup.
2. On the [new site](https://offer-compare.xiaosang.cc/), open the same menu and select **导入备份**. Import keeps existing offers and skips duplicates. If the combined list would exceed six, nothing changes. You can undo an import.

Backups include only saved personal offers. Examples, drafts and scoring preferences stay behind. **JSON backups are unencrypted and contain compensation details and notes.** Keep them private. Use JSON for transfers and CSV for spreadsheet analysis.

## Drafts and undo

Escape, close and cancel preserve saved values. Reopen the editor to resume a draft. **继续填写** resumes a new offer. Drafts last for the current tab. To start over, choose **放弃草稿** and confirm.

Undo and redo cover the last 30 changes. Refreshing, closing the page or syncing a change from another tab resets history. Each tab keeps its own list view, year and scenario. If two tabs edit the same offer, the later edit can be saved as a separate offer.

Calculations and offer storage stay in the browser. Browser profiles and domains do not sync automatically. Clearing site data removes saved offers.

## Open on your phone

[![Scan to open OfferLens](./assets/qr.png)](https://offer-compare.xiaosang.cc/)

## Documentation in Chinese

- [Original README and screenshot](./docs/README.original.md)
- [Source materials and requirements](./docs/requirements.md)
- [Calculations, assumptions and sources](./docs/calculation.md)

## Run and test locally

The local server needs Python 3. The app runs without a build. Local previews load no external scripts. Both public sites use Umami traffic analytics. For tests, use Node.js 22 or later and pnpm.

```sh
pnpm start
```

Open the [local preview](http://localhost:4826/). In another terminal, run the following commands. Skip the browser installation if the required versions are available.

```sh
pnpm install --frozen-lockfile
pnpm exec playwright install chromium webkit
pnpm test
pnpm run qa
pnpm run build
```

Tests use isolated browser contexts and save screenshots to `.artifacts/`. To test another preview, set `BASE_URL` with a trailing slash. The build copies public assets into `dist/`.

Company marks come from [Lobe Icons](https://github.com/lobehub/lobe-icons/tree/master/packages/static-svg) under the [MIT license](./assets/lobe-LICENSE.txt). Interface icons come from [Lucide](https://lucide.dev) under its [license](./assets/lucide-LICENSE.txt). Trademarks belong to their owners.
