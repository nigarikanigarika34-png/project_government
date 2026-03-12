export enum ChatState {
  START = "START",
  GREETING = "GREETING",
  CHECK_LOGIN = "CHECK_LOGIN",
  ASK_USE_PROFILE = "ASK_USE_PROFILE",
  ASK_NAME = "ASK_NAME",
  ASK_GENDER = "ASK_GENDER",
  ASK_AGE = "ASK_AGE",
  ASK_OCCUPATION = "ASK_OCCUPATION",
  ASK_INCOME = "ASK_INCOME",
  ASK_EDUCATION = "ASK_EDUCATION",
  ASK_STATE = "ASK_STATE",
  ASK_AADHAR = "ASK_AADHAR",
  PROCESS_ELIGIBILITY = "PROCESS_ELIGIBILITY",
  UPLOAD_DOCUMENTS = "UPLOAD_DOCUMENTS",
  SHOW_RESULTS = "SHOW_RESULTS"
}

export interface ChatMessage {
  role: "ai" | "user";
  text: string;
  options?: string[];
}

export const validateInput = (state: ChatState, input: string): string | null => {
  switch (state) {
    case ChatState.ASK_AGE:
      const age = parseInt(input);
      if (isNaN(age) || age <= 0 || age > 120) return "invalid_age";
      break;
    case ChatState.ASK_INCOME:
      const income = parseInt(input);
      if (isNaN(income) || income < 0) return "invalid_income";
      break;
    case ChatState.ASK_AADHAR:
      const aadhar = input.replace(/\s/g, '');
      if (aadhar.length !== 12 || isNaN(parseInt(aadhar))) return "invalid_aadhar";
      break;
    default:
      if (!input.trim()) return "Please provide a valid response.";
  }
  return null;
};
