# ContextGauge

**Know what a Gemini prompt will cost before you send it.**

Paste a prompt and ContextGauge shows how many tokens it uses, whether it fits the model, and what you'd pay each month. It's free, and you don't need an account or an API key.

### [Open ContextGauge](https://contextgauge.vercel.app)

[![The ContextGauge home page, with a handheld device showing a prompt's token count and cost](docs/landing.webp)](https://contextgauge.vercel.app)

## What you can do

- **See the size.** Get the token count from Gemini itself, and see which part of your prompt uses the most.
- **Check that it fits.** See how much of the model's limit you've used and how much is left.
- **Estimate the cost.** Enter how long the replies are and how often you'll send the prompt to get a monthly figure.
- **Compare models.** See the same prompt priced on nine Gemini models, side by side.

## How to use it

1. Open [Check a prompt](https://contextgauge.vercel.app/app).
2. Paste your prompt, or choose **Load an example** to look around first.
3. Read the token count under **Size**.
4. Open **Cost** and enter your reply length and requests per month.
5. Open **Compare** to see what other models would charge.

![The Compare tab, listing Gemini models with the tokens, space used and monthly cost for one prompt](docs/compare.webp)

## New to tokens?

Gemini reads text in small pieces called tokens. In English, one token is about four characters. Tokens matter for two reasons:

- **Price:** on Gemini's paid plan, you pay for the tokens you send and the tokens it writes back.
- **Limit:** each model can only read so many tokens at once. This is called its context window.

## Questions

**Does it cost anything?**
No. The dollar amounts show what Google would charge you for using Gemini on its paid plan.

**Is the token count an estimate?**
No, it comes from Gemini's own token counter. The cost is an estimate, because it depends on the reply length and number of requests you enter.

**Where do the prices come from?**
From [Google's pricing page](https://aistudio.google.com/docs/pricing), checked about once a day. If a price can't be read, ContextGauge uses the last one it saved.

**What happens to my prompt?**
It goes to the ContextGauge server and on to Google to be counted. ContextGauge doesn't save or log it. Google may use text sent on its free plan to improve its products, so leave out anything confidential.

## For developers

ContextGauge is built with Next.js, React and Tailwind CSS. See the [development guide](docs/DEVELOPMENT.md) to run your own copy.

## Credits

Created by Daniella Ochade. ContextGauge is an independent tool and isn't affiliated with Google.
