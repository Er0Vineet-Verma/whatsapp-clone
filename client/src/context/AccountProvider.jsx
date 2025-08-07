import React, { createContext, useContext, useReducer } from 'react';

const AccountContext = createContext();

const accountReducer = (state, action) => {
  switch (action.type) {
    case 'SET_ACCOUNT':
      return { ...state, account: action.payload };

    case 'SET_CONVERSATIONS':
      return { ...state, conversations: action.payload };

    case 'SET_ACTIVE_CONVERSATION':
      return { ...state, activeConversation: action.payload };

    case 'ADD_MESSAGE':
      return {
        ...state,
        conversations: state.conversations.map((conv) =>
          conv.id === action.payload.conversationId
            ? { ...conv, messages: [...conv.messages, action.payload.message] }
            : conv
        ),
      };

    case 'SET_ONLINE_USERS':
      return { ...state, onlineUsers: action.payload };

    case 'SET_SHOW_LOGIN_BUTTON':
      return { ...state, showloginButton: action.payload };

    case 'SET_SHOW_LOGOUT_BUTTON':
      return { ...state, showlogoutButton: action.payload };

    default:
      return state;
  }
};

const initialState = {
  account: null,
  conversations: [],
  activeConversation: null,
  onlineUsers: [],
  showloginButton: true,
  showlogoutButton: false,
};

export const AccountProvider = ({ children }) => {
  const [state, dispatch] = useReducer(accountReducer, initialState);

  const setAccount = (account) => dispatch({ type: 'SET_ACCOUNT', payload: account });
  const setConversations = (conversations) =>
    dispatch({ type: 'SET_CONVERSATIONS', payload: conversations });
  const setActiveConversation = (conversation) =>
    dispatch({ type: 'SET_ACTIVE_CONVERSATION', payload: conversation });
  const addMessage = (conversationId, message) =>
    dispatch({ type: 'ADD_MESSAGE', payload: { conversationId, message } });
  const setOnlineUsers = (users) => dispatch({ type: 'SET_ONLINE_USERS', payload: users });
  const setShowloginButton = (val) => dispatch({ type: 'SET_SHOW_LOGIN_BUTTON', payload: val });
  const setShowlogoutButton = (val) => dispatch({ type: 'SET_SHOW_LOGOUT_BUTTON', payload: val });

  return (
    <AccountContext.Provider
      value={{
        ...state,
        setAccount,
        setConversations,
        setActiveConversation,
        addMessage,
        setOnlineUsers,
        setShowloginButton,
        setShowlogoutButton,
      }}
    >
      {children}
    </AccountContext.Provider>
  );
};

export const useAccount = () => {
  const context = useContext(AccountContext);
  if (!context) throw new Error('useAccount must be used within AccountProvider');
  return context;
};

export default AccountProvider;
