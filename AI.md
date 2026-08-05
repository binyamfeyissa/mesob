Let's break down exactly how the AI works in Mesob Wallet.

### What AI model will we use?
We are building our own highly specialized models from scratch. We are **not** using a chatbot or a Large Language Model (like ChatGPT). Instead, we are using "traditional" machine learning models that are strictly driven by numbers. 

**Why this choice?**
Chatbots are great at generating text, but they are unpredictable at doing math and following strict rules. For a financial app, we need a system that makes lightning-fast, mathematically consistent decisions that we can explain to regulators. Our models are specifically designed to look at a spreadsheet of numbers and output a simple "Yes," "No," or a Risk Score.

### Will the model need training?
Yes, our models need to be trained.
* **What kind of data?** The AI learns from historical user behavior. For credit scoring, it looks at: "Does this user pay their community savings on time?" and "How much money do they usually keep in their wallet?" For fraud, it looks at: "How many transactions did they do today?" and "Are they suddenly sending money to 10 strangers?"
* **Where will the data come from?** It comes strictly from our own app's history. 
* **How much data?** To start making smart guesses, the AI needs a few hundred to a few thousand past examples. 
* **Ensuring high quality:** We explicitly hide sensitive personal information (like gender, religion, or ethnicity) from the AI so it cannot develop biases. We also have "fairness checks" built into the code that test the AI before it goes live to ensure it treats all demographic groups equally.

### If we don't have enough data yet, how will it work?
Since we are a new app, we have a **Rules Fallback** system. 
Think of the rules system like a strict bouncer at a club who checks IDs against a printed checklist. The AI, on the other hand, is like a smart security camera analyzing crowd behavior. If the camera hasn't learned what a "bad crowd" looks like yet, the bouncer still does their job using the basic rules (e.g., "If someone tries to send 50,000 ETB in one hour, block it immediately").

### How does the AI make decisions?
Let's walk through a loan application:
1. **The Request:** A user taps "Apply for Loan" on their phone.
2. **Gathering Clues:** The system instantly gathers their recent behavior—how much they save, how often they use the app, and if they've repaid past loans.
3. **The Score:** The AI acts like a very fast accountant. It compares this user's clues against thousands of past users it has studied.
4. **The Decision:** It outputs a single score (e.g., 712) and a list of reasons for that score (e.g., "Great savings habits").
5. **The Result:** The system checks if 712 is high enough. If yes, the loan is instantly approved and the money is deposited into their wallet.

### What infrastructure is required?
* **Where will it run?** It runs completely locally on our own servers, right next to the rest of our app's code.
* **Cloud or Local?** We do not send data out to external cloud AI providers like OpenAI or Google. 
* **Costs:** Because these are lightweight, numbers-based models, the cost is extremely low. It just requires standard server processing power, costing only pennies to run thousands of checks.

### What are the limitations?
* **What it does well:** It is incredibly fast and completely emotionless. It can spot a fraudster trying to structure 50 micro-transactions faster than a human ever could.
* **Mistakes to expect:**
  * **The "Cold Start":** If a brand new user joins the app, the AI has no clues to work with. It will temporarily refuse to score them or rely entirely on our basic manual rules.
  * **False Alarms:** Sometimes a user will do something totally legitimate (like buying a very expensive item they saved up for) that looks unusual. The AI might mistakenly flag it as fraud and temporarily block the transaction until a human branch officer reviews it.

### Why is this the best approach for our project?
This approach gives us **Predictability, Privacy, and Speed**. 
In finance, if a user asks, *"Why was my loan denied?"* you must be able to give them an exact reason. A chatbot might give a different, hallucinated answer every time you ask it. Our custom model will explicitly tell us exactly which mathematical factor caused the denial. Furthermore, because it runs on our own servers, our users' financial data never leaves our secure environment. 