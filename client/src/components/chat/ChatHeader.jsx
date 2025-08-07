import { Box, Typography, styled, IconButton } from '@mui/material';
import { Search, MoreVert } from '@mui/icons-material';
import { defaultProfilePicture } from '../../constants/data';
import { useAccount } from '../../context/AccountProvider';

const Header = styled(Box)`
  display: flex;
  align-items: center;
  padding: 10px 16px;
  background: #f0f2f5;
  border-bottom: 1px solid #ddd;
`;

const Image = styled('img')({
  width: 40,
  height: 40,
  objectFit: 'cover',
  borderRadius: '50%'
});

const NameArea = styled(Box)`
  display: flex;
  flex-direction: column;
  margin-left: 12px;
`;

const Name = styled(Typography)`
  font-weight: 600;
  font-size: 16px;
`;

const Status = styled(Typography)`
  font-size: 12px !important;
  color: rgba(0, 0, 0, 0.6);
`;

const RightContainer = styled(Box)`
  margin-left: auto;
  display: flex;
  align-items: center;
  & > * { margin-left: 8px; }
  & svg { font-size: 28px; color: #54656f; }
`;

const ChatHeader = ({ person }) => {
  const { onlineUsers } = useAccount();
  if (!person) return null;

  const isOnline = Array.isArray(onlineUsers) && onlineUsers.some(u => u.sub === person.sub);
  const url = person.picture || defaultProfilePicture;

  return (
    <Header>
      <Image src={url} alt={person.name || 'User'} />
      <NameArea>
        <Name>{person.name || 'Unknown'}</Name>
        <Status>{isOnline ? "Online" : "Offline"}</Status>
      </NameArea>
      <RightContainer>
        <IconButton><Search /></IconButton>
        <IconButton><MoreVert /></IconButton>
      </RightContainer>
    </Header>
  );
};
export default ChatHeader;
