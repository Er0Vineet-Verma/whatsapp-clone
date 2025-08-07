import React from 'react';
import { Box, CircularProgress, Typography } from '@mui/material';
import { keyframes } from '@mui/system';

const fadeIn = keyframes`
  from {
    opacity: 0;
    transform: scale(0.8);
  }
  to {
    opacity: 1;
    transform: scale(1);
  }
`;

const Loader = ({ message = 'Loading WhatsApp Clone...' }) => {
  return (
    <Box
      display="flex"
      flexDirection="column"
      justifyContent="center"
      alignItems="center"
      height="100vh"
      bgcolor="#f0f2f5"
      sx={{
        animation: `${fadeIn} 0.5s ease-in-out`,
      }}
    >
      <Box mb={3}>
        <CircularProgress 
          size={60}
          thickness={4}
          sx={{ 
            color: '#00a884',
            animationDuration: '2s',
          }}
        />
      </Box>
      <Typography 
        variant="h6" 
        color="text.secondary"
        sx={{ 
          fontWeight: 300,
          letterSpacing: 0.5,
        }}
      >
        {message}
      </Typography>
    </Box>
  );
};

export default Loader;
