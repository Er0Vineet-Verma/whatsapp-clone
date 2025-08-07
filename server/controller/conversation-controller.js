import Conversation from '../modal/Conversation.js';

export const newConversation = async (request, response) => {
    try {
        const senderId = request.body.senderId;
        const receiverId = request.body.receiverId;

        const exist = await Conversation.findOne({ members: { $all: [senderId, receiverId] } });

        if (exist) {
            return response.status(200).json('Conversation already exists');
        }

        const newConversation = new Conversation({
            members: [senderId, receiverId]
        });

        await newConversation.save();
        return response.status(200).json('Conversation saved successfully');
    } catch (error) {
        return response.status(500).json(error);
    }
}

export const getConversation = async (request, response) => {
    try {
        const senderId = request.body.senderId;
        const receiverId = request.body.receiverId;

        let conversation = await Conversation.findOne({ members: { $all: [senderId, receiverId] } });
        
        // If no conversation exists, create one
        if (!conversation) {
            conversation = new Conversation({
                members: [senderId, receiverId]
            });
            await conversation.save();
        }

        return response.status(200).json(conversation);
    } catch (error) {
        return response.status(500).json(error);
    }
}