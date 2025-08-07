import React, { useEffect, useState } from 'react';
import { styled, Box, List, ListItem, ListItemAvatar, ListItemText, IconButton, Avatar, CircularProgress } from '@mui/material';
import DonutLargeIcon from '@mui/icons-material/DonutLarge';
import ChatIcon from '@mui/icons-material/Chat';
import MoreVertIcon from '@mui/icons-material/MoreVert';

import { useAccount } from '../../context/AccountProvider';
import { getUsers } from '../../service/api';

const DrawerContainer = styled(Box)`
  width: 320px;
  background-color: #ededed;
  height: 100vh;
  display: flex;
  flex-direction: column;
  border-right: 1px solid #ddd;
  overflow-y: auto;
`;

const SidebarHeader = styled(Box)`
  display: flex;
  align-items: center;
  justify-content: space-between;
  background: #008069;
  height: 60px;
  padding: 0 16px;
`;

const ProfilePic = styled(Avatar)`
  width: 40px;
  height: 40px;
`;

const UserListContainer = styled(List)`
  flex-grow: 1;
  padding: 0;
  margin: 0;
  overflow-y: auto;
`;

const UserListItem = styled(ListItem)`
  cursor: pointer;
  &:hover {
    background-color: #d9fdd3;
  }
  &.active {
    background-color: #b2f2bb;
  }
`;

const StatusDot = styled('span')`
  width: 12px;
  height: 12px;
  border-radius: 50%;
  background-color: ${({ online }) => (online ? '#25D366' : '#ccc')};
  border: 2px solid white;
  position: absolute;
  bottom: 0;
  right: 0;
`;

const ChatDrawer = ({ socket }) => {
  const { account, activeConversation, setActiveConversation, onlineUsers } = useAccount();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchUsers = async () => {
      try {
        const allUsers = await getUsers();
        if (account?.sub) {
          const filtered = allUsers.filter(user => user.sub !== account.sub);
          setUsers(filtered);
        }
      } catch (error) {
        // Optionally handle error here
      } finally {
        setLoading(false);
      }
    };
    fetchUsers();
  }, [account]);

  const handleSelectUser = (user) => {
    setActiveConversation(user);
  };

  return (
    <DrawerContainer>
      <SidebarHeader>
        <ProfilePic src={account?.picture} alt="Me" />
        <Box>
          <IconButton sx={{ color: "white" }}>
            <DonutLargeIcon />
          </IconButton>
          <IconButton sx={{ color: "white" }}>
            <ChatIcon />
          </IconButton>
          <IconButton sx={{ color: "white" }}>
            <MoreVertIcon />
          </IconButton>
        </Box>
      </SidebarHeader>
      {loading ? (
        <Box flexGrow={1} display="flex" justifyContent="center" alignItems="center">
          <CircularProgress />
        </Box>
      ) : users.length === 0 ? (
        <Box flexGrow={1} display="flex" justifyContent="center" alignItems="center" p={2}>
          No contacts found. Log in with another account to start chatting.
        </Box>
      ) : (
        <UserListContainer>
          {users.map(user => {
            const isActive = activeConversation?.sub === user.sub;
            const isOnline = onlineUsers?.some(onlineUser => onlineUser.sub === user.sub);
            return (
              <UserListItem
                key={user.sub}
                onClick={() => handleSelectUser(user)}
                className={isActive ? 'active' : ''}
              >
                <ListItemAvatar>
                  <Box position="relative">
                    <Avatar src={user.picture} alt="Contact" sx={{ width: 48, height: 48 }} />
                    <StatusDot online={isOnline} />
                  </Box>
                </ListItemAvatar>
                <ListItemText primary={user.name || 'Unnamed'} />
              </UserListItem>
            );
          })}
        </UserListContainer>
      )}
    </DrawerContainer>
  );
};

export default ChatDrawer;
